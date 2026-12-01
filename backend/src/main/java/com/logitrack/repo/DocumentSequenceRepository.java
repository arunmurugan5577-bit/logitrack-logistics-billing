package com.logitrack.repo;

import com.logitrack.domain.DocumentSequence;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;

public interface DocumentSequenceRepository extends JpaRepository<DocumentSequence, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<DocumentSequence> findByPrefixAndSeqYear(String prefix, int seqYear);
}
