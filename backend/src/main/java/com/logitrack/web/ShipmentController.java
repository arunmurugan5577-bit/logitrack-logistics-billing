package com.logitrack.web;

import com.logitrack.domain.Invoice;
import com.logitrack.domain.Shipment;
import com.logitrack.domain.ShipmentEvent;
import com.logitrack.dto.Dtos.*;
import com.logitrack.service.InvoiceService;
import com.logitrack.service.ShipmentService;
import com.logitrack.service.SimulationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/shipments")
public class ShipmentController {
    private final ShipmentService service;
    private final SimulationService simulation;
    private final InvoiceService invoices;

    public ShipmentController(ShipmentService service, SimulationService simulation, InvoiceService invoices) {
        this.service = service;
        this.simulation = simulation;
        this.invoices = invoices;
    }

    @GetMapping
    public List<Shipment> list() {
        return service.list();
    }

    @GetMapping("/live")
    public List<LivePosition> live() {
        return service.activeFleet();
    }

    @GetMapping("/{id}")
    public Shipment get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    public Shipment create(@RequestBody Shipment s) {
        return service.create(s);
    }

    @PutMapping("/{id}")
    public Shipment update(@PathVariable Long id, @RequestBody Shipment s) {
        return service.update(id, s);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        simulation.stop(id);
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/status")
    public Shipment status(@PathVariable Long id, @Valid @RequestBody StatusUpdate update) {
        return service.updateStatus(id, update);
    }

    @GetMapping("/{id}/events")
    public List<ShipmentEvent> events(@PathVariable Long id) {
        return service.events(id);
    }

    @GetMapping("/{id}/route")
    public List<RoutePoint> route(@PathVariable Long id) {
        return service.route(id);
    }

    @GetMapping("/{id}/driver-link")
    public DriverLink driverLink(@PathVariable Long id) {
        return service.driverLink(id);
    }

    @GetMapping("/{id}/invoice-template")
    public Invoice invoiceTemplate(@PathVariable Long id) {
        return invoices.template(id, null);
    }

    @GetMapping("/{id}/simulation")
    public Map<String, Boolean> simulationState(@PathVariable Long id) {
        return Map.of("running", simulation.isRunning(id));
    }

    @PostMapping("/{id}/simulation/start")
    public Map<String, Boolean> startSimulation(@PathVariable Long id) {
        simulation.start(id);
        return Map.of("running", true);
    }

    @PostMapping("/{id}/simulation/stop")
    public Map<String, Boolean> stopSimulation(@PathVariable Long id) {
        simulation.stop(id);
        return Map.of("running", false);
    }
}
