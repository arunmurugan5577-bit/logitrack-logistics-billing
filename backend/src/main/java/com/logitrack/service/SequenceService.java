package com.logitrack.service;

import com.logitrack.domain.DocumentSequence;
import com.logitrack.repo.DocumentSequenceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

/** Generates document numbers like QT-2026-0001, BK-2026-0001, INV-2026-0001. */
@Service
public class SequenceService {
    private final DocumentSequenceRepository repo;

    public SequenceService(DocumentSequenceRepository repo) {
        this.repo = repo;
    }

    @Transactional
    public String next(String prefix) {
        int year = LocalDate.now().getYear();
        DocumentSequence seq = repo.findByPrefixAndSeqYear(prefix, year).orElseGet(() -> {
            DocumentSequence s = new DocumentSequence();
            s.setPrefix(prefix);
            s.setSeqYear(year);
            s.setLastValue(0);
            return repo.saveAndFlush(s);
        });
        seq.setLastValue(seq.getLastValue() + 1);
        repo.save(seq);
        return String.format("%s-%d-%04d", prefix, year, seq.getLastValue());
    }
}
