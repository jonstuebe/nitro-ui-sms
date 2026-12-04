package com.margelo.nitro.nitroui.sms

import androidx.core.content.FileProvider

/**
 * Hands the messaging app content:// URIs to the attachments, which
 * `HybridSMS` copies to cache/SMS first. Its own class, so the app manifest
 * can declare it beside any other FileProvider without their authorities or
 * paths clashing.
 */
class SMSFileProvider : FileProvider()
