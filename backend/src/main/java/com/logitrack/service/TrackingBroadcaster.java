package com.logitrack.service;

import com.logitrack.dto.Dtos.LivePosition;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

/** Pushes live positions to WebSocket subscribers. */
@Component
public class TrackingBroadcaster {
    private final SimpMessagingTemplate template;

    public TrackingBroadcaster(SimpMessagingTemplate template) {
        this.template = template;
    }

    public void publish(LivePosition position) {
        if (position.trackingNumber() != null) {
            template.convertAndSend("/topic/track/" + position.trackingNumber().toUpperCase(), position);
        }
        template.convertAndSend("/topic/fleet", position);
    }
}
