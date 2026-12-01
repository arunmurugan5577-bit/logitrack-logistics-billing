package com.logitrack.web;

import com.logitrack.domain.CompanySettings;
import com.logitrack.dto.Dtos.PublicCompany;
import com.logitrack.service.SettingsService;
import org.springframework.web.bind.annotation.*;

@RestController
public class SettingsController {
    private final SettingsService settings;

    public SettingsController(SettingsService settings) {
        this.settings = settings;
    }

    @GetMapping("/api/settings")
    public CompanySettings get() {
        return settings.get();
    }

    @PutMapping("/api/settings")
    public CompanySettings update(@RequestBody CompanySettings s) {
        return settings.update(s);
    }

    /** Company info for the public website (no bank details). */
    @GetMapping("/api/public/company")
    public PublicCompany publicCompany() {
        CompanySettings c = settings.get();
        return new PublicCompany(c.getCompanyName(), c.getAddress(), c.getPhone(), c.getEmail(), c.getWebsite(), c.getLogoDataUrl());
    }
}
