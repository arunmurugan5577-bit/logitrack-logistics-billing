package com.logitrack.domain;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

/** Location master: frequently used pickup / drop places. */
@Entity
@Table(name = "places")
@Getter
@Setter
public class Place extends BaseEntity {
    @NotBlank
    private String name;
    @Column(length = 500)
    private String address;
    private String city;
    private Double latitude;
    private Double longitude;
}
