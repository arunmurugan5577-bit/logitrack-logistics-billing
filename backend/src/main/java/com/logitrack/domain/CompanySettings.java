package com.logitrack.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

/** Single-row table holding company details printed on quotations and invoices. */
@Entity
@Table(name = "company_settings")
@Getter
@Setter
public class CompanySettings extends BaseEntity {
    private String companyName = "My Logistics Company";
    @Column(length = 500)
    private String address;
    private String phone;
    private String email;
    private String website;
    private String gstin;
    private String state;
    private BigDecimal defaultGstPercent = new BigDecimal("18");
    private String bankName;
    private String bankAccountNumber;
    private String bankIfsc;
    private String bankBranch;
    private String upiId;
    @Column(length = 2000)
    private String termsAndConditions;
    /** Logo as a data URL (data:image/png;base64,...) */
    @Column(columnDefinition = "TEXT")
    private String logoDataUrl;
}
