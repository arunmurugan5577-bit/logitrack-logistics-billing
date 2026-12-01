package com.logitrack.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Bill raised to the client - all charges on one screen. */
@Entity
@Table(name = "invoices")
@Getter
@Setter
public class Invoice extends BaseEntity {
    @Column(unique = true)
    private String invoiceNumber;
    private LocalDate invoiceDate;
    private LocalDate dueDate;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    private Client client;
    @ManyToOne(fetch = FetchType.EAGER)
    private Shipment shipment;
    @ManyToOne(fetch = FetchType.EAGER)
    private Quotation quotation;

    private String fromPlace;
    private String toPlace;
    private String vehicleNumber;
    @Column(length = 1000)
    private String materialDescription;
    private String quantity;
    private String weight;

    private BigDecimal packingCharge = BigDecimal.ZERO;
    private BigDecimal loadingCharge = BigDecimal.ZERO;
    private BigDecimal unloadingCharge = BigDecimal.ZERO;
    private BigDecimal transportCharge = BigDecimal.ZERO;
    private BigDecimal trackingCharge = BigDecimal.ZERO;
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

    private BigDecimal paidAmount = BigDecimal.ZERO;
    private BigDecimal balanceAmount = BigDecimal.ZERO;
    @Enumerated(EnumType.STRING)
    private Enums.PaymentStatus paymentStatus = Enums.PaymentStatus.UNPAID;

    private boolean cancelled;
    @Column(length = 1000)
    private String notes;
}
