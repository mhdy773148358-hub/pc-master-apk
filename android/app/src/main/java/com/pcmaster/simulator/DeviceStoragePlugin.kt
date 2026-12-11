package com.pcmaster.simulator

import android.Manifest
import android.content.ContentUris
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.io.File
import java.io.FileOutputStream

@CapacitorPlugin(
    name = "DeviceStorage",
    permissions = [
        Permission(alias = "images", strings = [Manifest.permission.READ_MEDIA_IMAGES]),
        Permission(alias = "video", strings = [Manifest.permission.READ_MEDIA_VIDEO]),
        Permission(alias = "audio", strings = [Manifest.permission.READ_MEDIA_AUDIO]),
        Permission(
            alias = "legacy",
            strings = [
                Manifest.permission.READ_EXTERNAL_STORAGE,
                Manifest.permission.WRITE_EXTERNAL_STORAGE
            ]
        )
    ]
)
class DeviceStoragePlugin : Plugin() {

    private fun hasAllFilesAccessInternal(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Environment.isExternalStorageManager()
        } else {
            getPermissionState("legacy") == PermissionState.GRANTED
        }
    }

    private fun hasMediaAccessInternal(): Boolean {
        if (hasAllFilesAccessInternal()) return true
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getPermissionState("video") == PermissionState.GRANTED ||
                getPermissionState("audio") == PermissionState.GRANTED ||
                getPermissionState("images") == PermissionState.GRANTED
        } else {
            getPermissionState("legacy") == PermissionState.GRANTED
        }
    }

    private fun resolveSafeStorageFile(segments: List<String>): File? {
        val root = Environment.getExternalStorageDirectory()
        val rootCanonical = root.canonicalFile
        var current = rootCanonical
        for (seg in segments) {
            val clean = seg.trim()
            if (clean.isEmpty() || clean == "." || clean == "..") continue
            current = File(current, clean)
        }
        val targetCanonical = current.canonicalFile
        if (!targetCanonical.path.startsWith(rootCanonical.path)) {
            return null
        }
        return targetCanonical
    }

    private fun jsArrayToSegments(arr: JSArray?): List<String> {
        val out = mutableListOf<String>()
        if (arr == null) return out
        for (i in 0 until arr.length()) {
            val s = arr.optString(i, "")
            if (s.isNotEmpty() && s != "." && s != "..") {
                out.add(s)
            }
        }
        return out
    }

    @PluginMethod
    fun getAccessStatus(call: PluginCall) {
        call.resolve(
            JSObject().apply {
                put("hasAllFilesAccess", hasAllFilesAccessInternal())
                put("hasMediaAccess", hasMediaAccessInternal())
                put("rootPath", Environment.getExternalStorageDirectory().absolutePath)
                put("sdkInt", Build.VERSION.SDK_INT)
            }
        )
    }

    @PluginMethod
    fun ensurePermissions(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val missing = mutableListOf<String>()
            if (getPermissionState("video") != PermissionState.GRANTED) missing.add("video")
            if (getPermissionState("audio") != PermissionState.GRANTED) missing.add("audio")
            if (getPermissionState("images") != PermissionState.GRANTED) missing.add("images")
            if (missing.isNotEmpty()) {
                requestPermissionForAliases(missing.toTypedArray(), call, "onMediaPermissionsResult")
                return
            }
        } else if (getPermissionState("legacy") != PermissionState.GRANTED) {
            requestPermissionForAlias("legacy", call, "onMediaPermissionsResult")
            return
        }

        call.resolve(
            JSObject().apply {
                put("hasAllFilesAccess", hasAllFilesAccessInternal())
                put("hasMediaAccess", hasMediaAccessInternal())
            }
        )
    }

    @PermissionCallback
    private fun onMediaPermissionsResult(call: PluginCall) {
        call.resolve(
            JSObject().apply {
                put("hasAllFilesAccess", hasAllFilesAccessInternal())
                put("hasMediaAccess", hasMediaAccessInternal())
            }
        )
    }

    @PluginMethod
    fun requestAllFilesAccess(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            if (Environment.isExternalStorageManager()) {
                call.resolve(JSObject().apply { put("granted", true) })
                return
            }
            try {
                val intent = Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION).apply {
                    data = Uri.parse("package:${context.packageName}")
                }
                startActivityForResult(call, intent, "onAllFilesResult")
            } catch (_: Exception) {
                try {
                    val fallback = Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION)
                    startActivityForResult(call, fallback, "onAllFilesResult")
                } catch (e: Exception) {
                    call.reject("Unable to open storage permission settings: ${e.message}")
                }
            }
        } else {
            if (getPermissionState("legacy") == PermissionState.GRANTED) {
                call.resolve(JSObject().apply { put("granted", true) })
            } else {
                requestPermissionForAlias("legacy", call, "onLegacyStorageResult")
            }
        }
    }

    @ActivityCallback
    private fun onAllFilesResult(call: PluginCall?, _result: ActivityResult) {
        call?.resolve(
            JSObject().apply {
                put("granted", hasAllFilesAccessInternal())
            }
        )
    }

    @PermissionCallback
    private fun onLegacyStorageResult(call: PluginCall) {
        call.resolve(
            JSObject().apply {
                put("granted", hasAllFilesAccessInternal())
            }
        )
    }

    @PluginMethod
    fun scanMediaStore(call: PluginCall) {
        val maxPerCategory = call.getInt("maxPerCategory", 250) ?: 250
        val items = JSArray()

        fun queryCollection(uri: Uri, kind: String, defaultMime: String) {
            val projection = arrayOf(
                MediaStore.MediaColumns._ID,
                MediaStore.MediaColumns.DISPLAY_NAME,
                MediaStore.MediaColumns.SIZE,
                MediaStore.MediaColumns.MIME_TYPE,
                MediaStore.MediaColumns.DATE_MODIFIED,
                MediaStore.MediaColumns.DATA
            )
            val sortOrder = "${MediaStore.MediaColumns.DATE_MODIFIED} DESC"

            try {
                context.contentResolver.query(uri, projection, null, null, sortOrder)?.use { cursor ->
                    val idIdx = cursor.getColumnIndex(MediaStore.MediaColumns._ID)
                    val nameIdx = cursor.getColumnIndex(MediaStore.MediaColumns.DISPLAY_NAME)
                    val sizeIdx = cursor.getColumnIndex(MediaStore.MediaColumns.SIZE)
                    val mimeIdx = cursor.getColumnIndex(MediaStore.MediaColumns.MIME_TYPE)
                    val dateIdx = cursor.getColumnIndex(MediaStore.MediaColumns.DATE_MODIFIED)
                    val dataIdx = cursor.getColumnIndex(MediaStore.MediaColumns.DATA)

                    var count = 0
                    while (cursor.moveToNext() && count < maxPerCategory) {
                        val id = if (idIdx >= 0) cursor.getLong(idIdx) else continue
                        val name = if (nameIdx >= 0) cursor.getString(nameIdx) ?: "media_$id" else "media_$id"
                        val size = if (sizeIdx >= 0) cursor.getLong(sizeIdx) else 0L
                        val mime = if (mimeIdx >= 0) cursor.getString(mimeIdx) ?: defaultMime else defaultMime
                        val modifiedSec = if (dateIdx >= 0) cursor.getLong(dateIdx) else 0L
                        val rawPath = if (dataIdx >= 0) cursor.getString(dataIdx) ?: "" else ""

                        val contentUri = ContentUris.withAppendedId(uri, id).toString()
                        val readableFileUri = if (rawPath.isNotEmpty() && File(rawPath).canRead()) {
                            Uri.fromFile(File(rawPath)).toString()
                        } else {
                            ""
                        }

                        items.put(
                            JSObject().apply {
                                put("key", "ms_${kind}_$id")
                                put("name", name)
                                put("kind", kind)
                                put("sizeBytes", size)
                                put("mimeType", mime)
                                put("lastModified", modifiedSec * 1000L)
                                put("contentUri", contentUri)
                                put("fileUri", readableFileUri)
                                put("filePath", rawPath)
                            }
                        )
                        count += 1
                    }
                }
            } catch (_: Exception) {
                // Skip collection if permission denied
            }
        }

        queryCollection(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, "video", "video/mp4")
        queryCollection(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, "audio", "audio/mpeg")
        queryCollection(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, "image", "image/jpeg")

        call.resolve(
            JSObject().apply {
                put("items", items)
                put("hasAllFilesAccess", hasAllFilesAccessInternal())
                put("hasMediaAccess", hasMediaAccessInternal())
            }
        )
    }

    @PluginMethod
    fun resolvePlayableFileUri(call: PluginCall) {
        val contentUriStr = call.getString("contentUri") ?: ""
        val filePath = call.getString("filePath") ?: ""
        val fileName = call.getString("name") ?: "media_${System.currentTimeMillis()}"

        if (filePath.isNotEmpty()) {
            val direct = File(filePath)
            if (direct.exists() && direct.canRead()) {
                call.resolve(JSObject().apply {
                    put("fileUri", Uri.fromFile(direct).toString())
                })
                return
            }
        }

        if (contentUriStr.isEmpty()) {
            call.reject("Missing URI")
            return
        }

        try {
            val cacheDir = File(context.cacheDir, "pcmaster_media_cache").apply { mkdirs() }
            val safeName = fileName.replace(Regex("[^A-Za-z0-9._-]"), "_")
            val destFile = File(cacheDir, "${contentUriStr.hashCode()}_$safeName")
            if (!destFile.exists() || destFile.length() == 0L) {
                val parsed = Uri.parse(contentUriStr)
                context.contentResolver.openInputStream(parsed)?.use { input ->
                    FileOutputStream(destFile).use { output ->
                        input.copyTo(output, 65536)
                    }
                } ?: run {
                    call.reject("Unable to open content stream")
                    return
                }
            }
            call.resolve(JSObject().apply {
                put("fileUri", Uri.fromFile(destFile).toString())
            })
        } catch (e: Exception) {
            call.reject("Failed to resolve media stream: ${e.message}")
        }
    }

    @PluginMethod
    fun listDirectory(call: PluginCall) {
        val segments = jsArrayToSegments(call.getArray("pathSegments"))
        val dir = resolveSafeStorageFile(segments)
        if (dir == null || !dir.exists() || !dir.isDirectory) {
            call.resolve(
                JSObject().apply {
                    put("entries", JSArray())
                    put("hasAllFilesAccess", hasAllFilesAccessInternal())
                    put("error", "Directory not found")
                }
            )
            return
        }

        val children = dir.listFiles()
        if (children == null) {
            call.resolve(
                JSObject().apply {
                    put("entries", JSArray())
                    put("hasAllFilesAccess", hasAllFilesAccessInternal())
                    put("error", if (hasAllFilesAccessInternal()) "Inaccessible folder" else "needs_all_files_permission")
                }
            )
            return
        }

        val entries = JSArray()
        children
            .sortedWith(compareBy<File>({ !it.isDirectory }, { it.name.lowercase() }))
            .forEach { child ->
                if (child.name.startsWith(".")) return@forEach
                val childSegs = JSArray().apply {
                    segments.forEach { put(it) }
                    put(child.name)
                }
                entries.put(
                    JSObject().apply {
                        put("name", child.name)
                        put("kind", if (child.isDirectory) "directory" else "file")
                        put("pathSegments", childSegs)
                        put("sizeBytes", if (child.isDirectory) 0L else child.length())
                        put("lastModified", child.lastModified())
                        put("fileUri", Uri.fromFile(child).toString())
                    }
                )
            }

        call.resolve(
            JSObject().apply {
                put("entries", entries)
                put("hasAllFilesAccess", hasAllFilesAccessInternal())
            }
        )
    }

    @PluginMethod
    fun createDirectory(call: PluginCall) {
        val parentSegs = jsArrayToSegments(call.getArray("parentPath"))
        val name = (call.getString("name") ?: "").trim()
        if (name.isEmpty()) {
            call.reject("Empty folder name")
            return
        }
        val target = resolveSafeStorageFile(parentSegs + name)
        if (target == null) {
            call.reject("Invalid path")
            return
        }
        val ok = target.exists() || target.mkdirs()
        call.resolve(JSObject().apply { put("ok", ok) })
    }

    @PluginMethod
    fun writeFile(call: PluginCall) {
        val parentSegs = jsArrayToSegments(call.getArray("parentPath"))
        val name = (call.getString("name") ?: "").trim()
        val base64Data = call.getString("base64Data") ?: ""
        if (name.isEmpty()) {
            call.reject("Empty file name")
            return
        }
        val target = resolveSafeStorageFile(parentSegs + name)
        if (target == null) {
            call.reject("Invalid path")
            return
        }
        try {
            target.parentFile?.mkdirs()
            val bytes = Base64.decode(base64Data, Base64.DEFAULT)
            target.writeBytes(bytes)
            call.resolve(JSObject().apply { put("ok", true) })
        } catch (e: Exception) {
            call.reject("Write failed: ${e.message}")
        }
    }

    @PluginMethod
    fun renameEntry(call: PluginCall) {
        val pathSegs = jsArrayToSegments(call.getArray("pathSegments"))
        val newName = (call.getString("newName") ?: "").trim()
        if (pathSegs.isEmpty() || newName.isEmpty()) {
            call.reject("Invalid rename parameters")
            return
        }
        val src = resolveSafeStorageFile(pathSegs)
        val dest = resolveSafeStorageFile(pathSegs.dropLast(1) + newName)
        if (src == null || dest == null || !src.exists()) {
            call.reject("Source not found")
            return
        }
        val ok = src.renameTo(dest)
        call.resolve(JSObject().apply { put("ok", ok) })
    }

    @PluginMethod
    fun deleteEntry(call: PluginCall) {
        val pathSegs = jsArrayToSegments(call.getArray("pathSegments"))
        if (pathSegs.isEmpty()) {
            call.reject("Cannot delete storage root")
            return
        }
        val target = resolveSafeStorageFile(pathSegs)
        if (target == null || !target.exists()) {
            call.resolve(JSObject().apply { put("ok", false) })
            return
        }
        val ok = target.deleteRecursively()
        call.resolve(JSObject().apply { put("ok", ok) })
    }

    @PluginMethod
    fun copyOrMoveEntry(call: PluginCall) {
        val mode = call.getString("mode") ?: "copy"
        val srcSegs = jsArrayToSegments(call.getArray("srcPath"))
        val destSegs = jsArrayToSegments(call.getArray("destPath"))
        if (srcSegs.isEmpty()) {
            call.reject("Empty source path")
            return
        }
        val src = resolveSafeStorageFile(srcSegs)
        val destDir = resolveSafeStorageFile(destSegs)
        if (src == null || destDir == null || !src.exists()) {
            call.reject("Source or destination not found")
            return
        }
        destDir.mkdirs()
        val target = File(destDir, src.name)
        try {
            if (mode == "cut") {
                if (!src.renameTo(target)) {
                    src.copyRecursively(target, overwrite = true)
                    src.deleteRecursively()
                }
            } else {
                src.copyRecursively(target, overwrite = true)
            }
            call.resolve(JSObject().apply { put("ok", true) })
        } catch (e: Exception) {
            call.reject("Transfer failed: ${e.message}")
        }
    }
}
