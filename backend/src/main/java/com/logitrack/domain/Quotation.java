package com.logitrack.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "quotations")
@Getter
@Setter
public class Quotation extends BaseEntity {
    @Column(unique = true)
    private String quotationNumber;
    private LocalDate quotationDate;
    private LocalDate validUntil;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    private Client client;

    private String fromPlace;
    private String toPlace;
    private String vehicleType;
    @Column(length = 1000)
    private String materialDescription;

    private BigDecimal vehicleRent = BigDecimal.ZERO;
    private BigDecimal labourCharge = BigDecimal.ZERO;
    private BigDecimal materialCost = BigDecimal.ZERO;
    private String otherChargesLabel;
    private BigDecimal otherCharges = BigDecimal.ZERO;
    private BigDecimal discount = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    private Enums.TaxType taxType = Enums.TaxType.INTRA_STATE;
    private BigDecimal gstPercent = BigDecimal.ZERO;

    private BigDecimal subtotal = BigDecimal.ZERO;
    private BigDecimal taxableAmount = BigDecimal.ZERO;
    private BigDecimal cgst = BigDecimal.ZERO;
    private BigDecimal sgst = BigDecimal.ZERO;
    private BigDecimal igst = BigDecimal.ZERO;
    private BigDecimal roundOff = BigDecimal.ZERO;
    private BigDecimal grandTotal = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    private Enums.QuotationStatus status = Enums.QuotationStatus.DRAFT;

    @Column(length = 1000)
    private String notes;
}
