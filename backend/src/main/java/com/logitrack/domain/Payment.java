package com.logitrack.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "payments")
@Getter
@Setter
public class Payment extends BaseEntity {
    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Invoice invoice;
    private LocalDate paymentDate;
    private BigDecimal amount;
    @Enumerated(EnumType.STRING)
    private Enums.PaymentMode mode = Enums.PaymentMode.CASH;
    private String reference;
    private String remarks;
}
