package com.logitrack.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.util.Arrays;
import java.util.Map;

/**
 * STOMP over WebSocket.
 * - /topic/track/{trackingNumber} : public, one shipment (client tracking page)
 * - /topic/fleet                  : all vehicles (admin live map) - needs a valid JWT on CONNECT
 */
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final JwtDecoder jwtDecoder;

    @Value("${app.cors.allowed-origins}")
    private String allowedOrigins;

    public WebSocketConfig(JwtDecoder jwtDecoder) {
        this.jwtDecoder = jwtDecoder;
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic");
        registry.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        String[] origins = Arrays.stream(allowedOrigins.split(",")).map(String::trim).toArray(String[]::new);
        registry.addEndpoint("/ws").setAllowedOriginPatterns(origins);
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor acc = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (acc == null || acc.getCommand() == null) return message;
                Map<String, Object> session = acc.getSessionAttributes();
                if (acc.getCommand() == StompCommand.CONNECT) {
                    String auth = acc.getFirstNativeHeader("Authorization");
                    if (auth != null && auth.startsWith("Bearer ") && session != null) {
                        try {
                            jwtDecoder.decode(auth.substring(7));
                            session.put("staff", Boolean.TRUE);
                        } catch (Exception ignored) {
                            // invalid token: connection stays public-only
                        }
                    }
                }
                if (acc.getCommand() == StompCommand.SUBSCRIBE) {
                    String dest = acc.getDestination();
                    boolean staff = session != null && Boolean.TRUE.equals(session.get("staff"));
                    if (dest == null || (!dest.startsWith("/topic/track/") && !staff)) {
                        throw new MessagingException("Not allowed to subscribe to " + dest);
                    }
                }
                if (acc.getCommand() == StompCommand.SEND) {
                    throw new MessagingException("Sending is not supported");
                }
                return message;
            }
        });
    }
}
