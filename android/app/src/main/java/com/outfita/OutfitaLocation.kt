package com.outfita

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ViewManager

class OutfitaLocationPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext) = listOf<NativeModule>(OutfitaLocation(context))
    override fun createViewManagers(context: ReactApplicationContext) = emptyList<ViewManager<*, *>>()
}

class OutfitaLocation(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OutfitaLocation"

    private val mainHandler = Handler(Looper.getMainLooper())

    private fun coordinates(location: Location): WritableMap =
        Arguments.createMap().apply {
            putDouble("latitude", location.latitude)
            putDouble("longitude", location.longitude)
        }

    private fun hasPermission(context: Context): Boolean {
        val coarse = context.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)
        return coarse == PackageManager.PERMISSION_GRANTED
    }

    @ReactMethod
    fun getCurrentLocation(promise: Promise) {
        val context = reactApplicationContext
        if (!hasPermission(context)) {
            promise.reject("PERMISSION_DENIED", "Location permission is not granted.")
            return
        }
        val manager = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
        if (manager == null) {
            promise.reject("UNAVAILABLE", "Location service is not available.")
            return
        }
        try {
            val providers = manager.getProviders(true)
            val provider = when {
                providers.contains(LocationManager.NETWORK_PROVIDER) -> LocationManager.NETWORK_PROVIDER
                providers.contains(LocationManager.GPS_PROVIDER) -> LocationManager.GPS_PROVIDER
                else -> {
                    promise.reject("UNAVAILABLE", "Location is turned off.")
                    return
                }
            }
            val lastKnown = providers
                .mapNotNull { provider ->
                    try {
                        manager.getLastKnownLocation(provider)
                    } catch (_: SecurityException) {
                        null
                    } catch (_: IllegalArgumentException) {
                        null
                    }
                }
                .maxByOrNull { it.elapsedRealtimeNanos }
            if (lastKnown != null && isRecent(lastKnown)) {
                promise.resolve(coordinates(lastKnown))
                return
            }
            requestLocation(manager, provider, promise)
        } catch (_: SecurityException) {
            promise.reject("PERMISSION_DENIED", "Location permission is not granted.")
        } catch (_: Exception) {
            promise.reject("UNAVAILABLE", "Could not get the device location.")
        }
    }

    private fun isRecent(location: Location): Boolean =
        SystemClock.elapsedRealtimeNanos() - location.elapsedRealtimeNanos in 0L..(MAX_AGE_MS * 1_000_000L)

    @Suppress("DEPRECATION")
    private fun requestLocation(
        manager: LocationManager,
        provider: String,
        promise: Promise
    ) {
        var settled = false
        var listener: LocationListener? = null
        val timeout = Runnable {
            if (settled) return@Runnable
            settled = true
            listener?.let {
                try {
                    manager.removeUpdates(it)
                } catch (_: Exception) {
                }
            }
            promise.reject("UNAVAILABLE", "Location is not available right now.")
        }
        listener = object : LocationListener {
            override fun onLocationChanged(location: Location) {
                if (settled) return
                settled = true
                mainHandler.removeCallbacks(timeout)
                try {
                    manager.removeUpdates(this)
                } catch (_: Exception) {
                }
                if (isRecent(location)) {
                    promise.resolve(coordinates(location))
                } else {
                    promise.reject("UNAVAILABLE", "Location is stale.")
                }
            }

            override fun onProviderEnabled(provider: String) {}

            override fun onProviderDisabled(provider: String) {}

            @Deprecated("Deprecated in Java")
            override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
        }
        manager.requestSingleUpdate(provider, listener, Looper.getMainLooper())
        mainHandler.postDelayed(timeout, TIMEOUT_MS)
    }

    private companion object {
        const val MAX_AGE_MS = 10 * 60 * 1000L
        const val TIMEOUT_MS = 10000L
    }
}
