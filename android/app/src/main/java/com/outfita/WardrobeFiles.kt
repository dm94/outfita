package com.outfita

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.util.Base64
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors

class WardrobeFilesPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext) = listOf<NativeModule>(WardrobeFiles(reactContext))
    override fun createViewManagers(reactContext: ReactApplicationContext) = emptyList<ViewManager<*, *>>()
}

class WardrobeFiles(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "WardrobeFiles"
    private val worker = Executors.newSingleThreadExecutor()
    private val resolver get() = context.contentResolver
    private data class Request(val promise: Promise, val json: String?)
    private var pending: Request? = null
    private val listener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != 6841) return
            val request = pending ?: return
            pending = null
            val uri = data?.data
            if (resultCode != Activity.RESULT_OK || uri == null) {
                request.promise.resolve(null)
                return
            }
            worker.execute {
                try {
                    if (request.json != null) {
                        checkNotNull(resolver.openOutputStream(uri, "wt")).bufferedWriter().use { it.write(request.json) }
                        request.promise.resolve(true)
                    } else {
                        val json = checkNotNull(resolver.openInputStream(uri)).bufferedReader().use { reader ->
                            val buffer = CharArray(8192)
                            buildString {
                                while (true) {
                                    val count = reader.read(buffer)
                                    if (count < 0) break
                                    require(length + count <= 16 * 1024 * 1024) { "Backup exceeds the 16 MiB text limit" }
                                    append(buffer, 0, count)
                                }
                            }
                        }
                        request.promise.resolve(json)
                    }
                } catch (e: Exception) { request.promise.reject("DOCUMENT", e) }
            }
        }
    }

    init { context.addActivityEventListener(listener) }

    @ReactMethod
    fun document(json: String?, name: String?, promise: Promise) {
        context.runOnUiQueueThread {
            if (pending != null) {
                promise.reject("BUSY", "A file picker is already open")
                return@runOnUiQueueThread
            }
            val intent = Intent(if (json == null) Intent.ACTION_OPEN_DOCUMENT else Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
            intent.type = if (json == null) "*/*" else "application/json"
            if (name != null) intent.putExtra(Intent.EXTRA_TITLE, name)
            pending = Request(promise, json)
            try {
                checkNotNull(context.currentActivity).startActivityForResult(intent, 6841)
            } catch (e: Exception) {
                pending = null
                promise.reject("PICKER", e)
            }
        }
    }

    @ReactMethod
    fun photo(path: String, maxSide: Int, maxBytes: Int, promise: Promise) {
        worker.execute {
            try {
                val uri = Uri.parse(path)
                val options = BitmapFactory.Options().apply { inJustDecodeBounds = true; inSampleSize = 1 }
                resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) }
                require(options.outWidth > 0 && options.outHeight > 0 && maxSide > 0)
                val side = maxOf(options.outWidth, options.outHeight)
                while (side / options.inSampleSize > maxSide * 2) options.inSampleSize *= 2
                options.inJustDecodeBounds = false
                val source = checkNotNull(resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) })
                val orientation = runCatching {
                    resolver.openInputStream(uri)?.use { ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1) }
                }.getOrNull()
                val scale = minOf(1f, maxSide.toFloat() / maxOf(source.width, source.height))
                val matrix = Matrix().apply {
                    setScale(scale, scale)
                    if (orientation in listOf(2, 4, 5, 7)) postScale(-1f, 1f)
                    postRotate(when (orientation) { 3, 4 -> 180f; 6, 7 -> 90f; 5, 8 -> -90f; else -> 0f })
                }
                val scaled = Bitmap.createBitmap(source, 0, 0, source.width, source.height, matrix, true)
                val output = Bitmap.createBitmap(scaled.width, scaled.height, Bitmap.Config.ARGB_8888)
                Canvas(output).apply { drawColor(Color.WHITE); drawBitmap(scaled, 0f, 0f, null) }
                if (scaled !== source) scaled.recycle()
                source.recycle()
                val bytes = ByteArrayOutputStream()
                for (quality in listOf(82, 70, 55, 40, 25)) {
                    bytes.reset()
                    check(output.compress(Bitmap.CompressFormat.JPEG, quality, bytes))
                    if (bytes.size() <= maxBytes) break
                }
                output.recycle()
                require(bytes.size() <= maxBytes)
                promise.resolve(Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP))
            } catch (e: Exception) { android.util.Log.w("WardrobeFiles", e.javaClass.simpleName); promise.reject("PHOTO", e) }
        }
    }

    override fun invalidate() {
        context.removeActivityEventListener(listener)
        worker.shutdown()
        super.invalidate()
    }
}
