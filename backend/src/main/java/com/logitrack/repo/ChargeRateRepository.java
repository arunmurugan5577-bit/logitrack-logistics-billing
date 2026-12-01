package com.logitrack.repo;

import com.logitrack.domain.ChargeRate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ChargeRateRepository extends JpaRepository<ChargeRate, Long> {
    Optional<ChargeRate> findByCodeIgnoreCase(String code);
}
