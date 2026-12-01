import { Injectable } from '@angular/core';
import { Client } from '@stomp/stompjs';
import { Observable } from 'rxjs';

/** Subscribes to live tracking topics over STOMP / WebSocket. */
@Injectable({ providedIn: 'root' })
export class LiveService {
  private url() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    return `${proto}://${location.host}/ws`;
  }

  watch<T>(destination: string, token?: string | null): Observable<T> {
    return new Observable<T>((subscriber) => {
      const client = new Client({
        brokerURL: this.url(),
        reconnectDelay: 4000,
        heartbeatIncoming: 10000,
        heartbeatOutgoing: 10000,
        connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
        onConnect: () => {
          client.subscribe(destination, (msg) => {
            try {
              subscriber.next(JSON.parse(msg.body) as T);
            } catch {
              /* ignore bad frame */
            }
          });
        },
      });
      client.activate();
      return () => {
        void client.deactivate();
      };
    });
  }
}
