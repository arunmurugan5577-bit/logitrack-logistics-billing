package com.logitrack.domain;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "vehicles")
@Getter
@Setter
public class Vehicle extends BaseEntity {
    @NotBlank
    @Column(unique = true, nullable = false)
    private String vehicleNumber;
    /** e.g. Tata Ace, 407, 14ft, 20ft, Container */
    private String vehicleType;
    private String capacity;
    private BigDecimal defaultRent = BigDecimal.ZERO;
    private BigDecimal ratePerKm = BigDecimal.ZERO;
    private boolean active = true;
}
