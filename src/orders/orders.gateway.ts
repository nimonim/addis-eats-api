import { OnEvent } from '@nestjs/event-emitter';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import {
  ORDER_STATUS_CHANGED_EVENT,
  OrderStatusChangedEvent,
} from '../common/events/domain-events';

@WebSocketGateway({ namespace: '/orders' })
export class OrdersGateway {
  @WebSocketServer()
  server?: Server;

  @SubscribeMessage('join.order')
  handleJoinOrder(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { orderId?: number },
  ): void {
    if (
      typeof payload?.orderId === 'number' &&
      Number.isInteger(payload.orderId) &&
      payload.orderId > 0
    ) {
      void client.join(`order:${payload.orderId}`);
    }
  }

  @OnEvent(ORDER_STATUS_CHANGED_EVENT)
  handleOrderStatusChanged(payload: OrderStatusChangedEvent): void {
    this.server
      ?.to(`order:${payload.orderId}`)
      .emit('order.status', payload);
  }
}
