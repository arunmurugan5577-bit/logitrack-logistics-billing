package com.logitrack.service;

import com.logitrack.domain.CompanySettings;
import com.logitrack.repo.CompanySettingsRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SettingsService {
    private final CompanySettingsRepository repo;

    public SettingsService(CompanySettingsRepository repo) {
        this.repo = repo;
    }

    @Transactional
    public CompanySettings get() {
        return repo.findFirstByOrderByIdAsc().orElseGet(() -> repo.save(new CompanySettings()));
    }

    @Transactional
    public CompanySettings update(CompanySettings incoming) {
        CompanySettings current = get();
        incoming.setId(current.getId());
        incoming.setCreatedAt(current.getCreatedAt());
        return repo.save(incoming);
    }
}
