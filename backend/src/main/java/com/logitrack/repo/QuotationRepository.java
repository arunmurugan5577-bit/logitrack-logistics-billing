package com.logitrack.repo;

import com.logitrack.domain.Enums;
import com.logitrack.domain.Quotation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface QuotationRepository extends JpaRepository<Quotation, Long> {
    List<Quotation> findAllByOrderByIdDesc();

    List<Quotation> findByQuotationDateBetweenOrderByQuotationDateAsc(LocalDate from, LocalDate to);

    long countByStatus(Enums.QuotationStatus status);
}
