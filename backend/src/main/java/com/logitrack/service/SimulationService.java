package com.logitrack.service;

import com.logitrack.domain.Enums;
import com.logitrack.domain.Shipment;
import com.logitrack.dto.Dtos.LocationUpdate;
import com.logitrack.web.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Demo helper: moves a vehicle from pickup to drop point so live tracking can be
 * shown without a real driver phone. Uses the pickup / drop coordinates of the shipment.
 */
@Service
public class SimulationService {
    private static final Logger log = LoggerFactory.getLogger(SimulationService.class);
    private static final int STEPS = 150;

    private record Sim(double fromLat, double fromLng, double toLat, double toLng, int step) {}

    private final Map<Long, Sim> running = new ConcurrentHashMap<>();
    private final ShipmentService shipments;

    public SimulationService(ShipmentService shipments) {
        this.shipments = shipments;
    }

    public boolean isRunning(Long id) {
        return running.containsKey(id);
    }

    public void start(Long id) {
        Shipment s = shipments.get(id);
        if (s.getFromLat() == null || s.getFromLng() == null || s.getToLat() == null || s.getToLng() == null) {
            throw ApiException.bad("Set pickup and drop points on the map before starting the simulation");
        }
        double startLat = s.getFromLat(), startLng = s.getFromLng();
        int step = 0;
        if (s.getCurrentLat() != null && s.getCurrentLng() != null && s.getStatus() == Enums.ShipmentStatus.IN_TRANSIT) {
            // continue from the current position
            startLat = s.getCurrentLat();
            startLng = s.getCurrentLng();
        }
        shipments.startTrip(s);
        running.put(id, new Sim(startLat, startLng, s.getToLat(), s.getToLng(), step));
    }

    public void stop(Long id) {
        running.remove(id);
    }

    @Scheduled(fixedRate = 2000)
    public void tick() {
        running.forEach((id, sim) -> {
            try {
                int next = sim.step() + 1;
                double t = (double) next / STEPS;
                // small wobble so the path does not look perfectly straight
                double wobble = Math.sin(t * Math.PI * 6) * 0.0025 * (1 - t);
                double lat = sim.fromLat() + (sim.toLat() - sim.fromLat()) * t + wobble;
                double lng = sim.fromLng() + (sim.toLng() - sim.fromLng()) * t - wobble;
                Shipment s = shipments.get(id);
                if (!s.isTripActive()) {
                    running.remove(id);
                    return;
                }
                shipments.recordLocation(s, new LocationUpdate(lat, lng, 35 + Math.random() * 25, 10.0));
                if (next >= STEPS) {
                    running.remove(id);
                    shipments.stopTrip(shipments.get(id));
                } else {
                    running.put(id, new Sim(sim.fromLat(), sim.fromLng(), sim.toLat(), sim.toLng(), next));
                }
            } catch (Exception e) {
                log.warn("Simulation for shipment {} stopped: {}", id, e.getMessage());
                running.remove(id);
            }
        });
    }
}
