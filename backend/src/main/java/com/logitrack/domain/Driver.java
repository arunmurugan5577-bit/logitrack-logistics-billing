package com.logitrack.domain;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "drivers")
@Getter
@Setter
public class Driver extends BaseEntity {
    @NotBlank
    private String name;
    private String phone;
    private String licenseNumber;

    @ManyToOne(fetch = FetchType.EAGER)
    private Vehicle vehicle;

    private boolean active = true;
}
