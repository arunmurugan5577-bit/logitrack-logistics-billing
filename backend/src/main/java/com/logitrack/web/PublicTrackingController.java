package com.logitrack.web;

import com.logitrack.dto.Dtos.TrackingView;
import com.logitrack.service.ShipmentService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/public/track")
public class PublicTrackingController {
    private final ShipmentService service;

    public PublicTrackingController(ShipmentService service) {
        this.service = service;
    }

    @GetMapping("/{trackingNumber}")
    public TrackingView track(@PathVariable String trackingNumber) {
        return service.trackingView(trackingNumber);
    }
}
