package com.logitrack.web;

import com.logitrack.domain.Shipment;
import com.logitrack.dto.Dtos.DriverTripView;
import com.logitrack.dto.Dtos.LocationUpdate;
import com.logitrack.dto.Dtos.StatusUpdate;
import com.logitrack.service.ShipmentService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

/**
 * Used by the driver phone page. The long random token in the link identifies the trip,
 * so drivers do not need a username / password.
 */
@RestController
@RequestMapping("/api/driver/{token}")
public class DriverTripController {
    private final ShipmentService service;

    public DriverTripController(ShipmentService service) {
        this.service = service;
    }

    @GetMapping
    public DriverTripView trip(@PathVariable String token) {
        return service.driverView(service.byToken(token));
    }

    @PostMapping("/start")
    public DriverTripView start(@PathVariable String token) {
        return service.driverView(service.startTrip(service.byToken(token)));
    }

    @PostMapping("/stop")
    public DriverTripView stop(@PathVariable String token) {
        return service.driverView(service.stopTrip(service.byToken(token)));
    }

    @PostMapping("/location")
    public DriverTripView location(@PathVariable String token, @Valid @RequestBody LocationUpdate loc) {
        Shipment s = service.byToken(token);
        if (!s.isTripActive()) throw ApiException.bad("Trip is not started");
        return service.driverView(service.recordLocation(s, loc));
    }

    @PostMapping("/status")
    public DriverTripView status(@PathVariable String token, @Valid @RequestBody StatusUpdate update) {
        return service.driverView(service.applyStatus(service.byToken(token), update));
    }
}
