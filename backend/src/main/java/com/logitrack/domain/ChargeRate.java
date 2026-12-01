package com.logitrack.domain;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

/** Charge master: default amounts for labour, packing, loading, unloading, tracking. */
@Entity
@Table(name = "charge_rates")
@Getter
@Setter
public class ChargeRate extends BaseEntity {
    /** LABOUR, PACKING, LOADING, UNLOADING, TRACKING, TRANSPORT */
    @NotBlank
    @Column(unique = true, nullable = false)
    private String code;
    @NotBlank
    private String name;
    private BigDecimal defaultAmount = BigDecimal.ZERO;
}
