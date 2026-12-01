package com.logitrack.domain;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "clients")
@Getter
@Setter
public class Client extends BaseEntity {
    @NotBlank
    private String name;
    @Column(length = 500)
    private String address;
    private String city;
    private String state;
    private String pincode;
    private String phone;
    private String email;
    private String gstin;
    private boolean active = true;
}
