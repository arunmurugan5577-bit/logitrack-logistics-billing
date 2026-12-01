package com.logitrack.repo;

import com.logitrack.domain.Invoice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {
    List<Invoice> findAllByOrderByIdDesc();

    List<Invoice> findByInvoiceDateBetweenAndCancelledFalseOrderByInvoiceDateAsc(LocalDate from, LocalDate to);

    List<Invoice> findByCancelledFalseAndBalanceAmountGreaterThanOrderByInvoiceDateAsc(BigDecimal amount);

    List<Invoice> findByShipmentId(Long shipmentId);

    @Query("select coalesce(sum(i.grandTotal), 0) from Invoice i where i.cancelled = false and i.invoiceDate between :from and :to")
    BigDecimal sumGrandTotal(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("select coalesce(sum(i.balanceAmount), 0) from Invoice i where i.cancelled = false")
    BigDecimal sumOutstanding();
}
