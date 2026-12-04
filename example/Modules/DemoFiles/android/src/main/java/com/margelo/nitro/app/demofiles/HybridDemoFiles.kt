package com.margelo.nitro.app.demofiles

import android.net.Uri
import android.util.Base64
import com.margelo.nitro.renderer.AndroidHost
import java.io.File

class HybridDemoFiles : HybridDemoFilesSpec() {
  override fun cacheDirectory(): String = Uri.fromFile(AndroidHost.context.cacheDir).toString() + "/"

  override fun writeCacheFile(path: String, base64: String): String {
    val file = File(AndroidHost.context.cacheDir, path)
    file.parentFile?.mkdirs()
    file.writeBytes(Base64.decode(base64, Base64.DEFAULT))
    return Uri.fromFile(file).toString()
  }

  companion object : HybridDemoFilesSpec.Companion {
    override fun constructor() = HybridDemoFiles()
  }
}
