package com.outfita

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class OutfitaSecretsPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext) = listOf<NativeModule>(OutfitaSecrets(context))
    override fun createViewManagers(context: ReactApplicationContext) = emptyList<ViewManager<*, *>>()
}

class OutfitaSecrets(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "OutfitaSecrets"

    private val alias = "outfita.vision.v1"

    @Synchronized
    private fun key(create: Boolean): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(alias, null) as? SecretKey)?.let { return it }
        check(create)
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        val purposes = KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        generator.init(
            KeyGenParameterSpec.Builder(alias, purposes)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        )
        return generator.generateKey()
    }

    @ReactMethod
    fun encrypt(value: String, endpoint: String, promise: Promise) {
        try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, key(true))
            cipher.updateAAD(endpoint.toByteArray())
            val iv = checkNotNull(cipher.iv)
            check(iv.size == 12)
            val sealed = cipher.doFinal(value.toByteArray())
            promise.resolve(Base64.encodeToString(iv + sealed, Base64.NO_WRAP))
        } catch (_: Exception) {
            promise.reject("KEYSTORE", "Could not protect the API key.")
        }
    }

    @ReactMethod
    fun decrypt(value: String, endpoint: String, promise: Promise) {
        try {
            val sealed = Base64.decode(value, Base64.NO_WRAP)
            require(sealed.size > 12 + 16)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key(false), GCMParameterSpec(128, sealed, 0, 12))
            cipher.updateAAD(endpoint.toByteArray())
            promise.resolve(String(cipher.doFinal(sealed, 12, sealed.size - 12), Charsets.UTF_8))
        } catch (_: Exception) {
            promise.reject("KEYSTORE", "Could not read the API key.")
        }
    }
}
