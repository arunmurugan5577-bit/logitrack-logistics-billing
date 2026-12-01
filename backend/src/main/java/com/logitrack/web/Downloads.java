package com.logitrack.web;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

final class Downloads {
    private Downloads() {}

    static ResponseEntity<byte[]> file(byte[] bytes, String filename, MediaType type, boolean inline) {
        ContentDisposition cd = (inline ? ContentDisposition.inline() : ContentDisposition.attachment())
                .filename(filename).build();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, cd.toString())
                .contentType(type)
                .body(bytes);
    }

    static ResponseEntity<byte[]> pdf(byte[] bytes, String filename) {
        return file(bytes, filename, MediaType.APPLICATION_PDF, true);
    }
}
