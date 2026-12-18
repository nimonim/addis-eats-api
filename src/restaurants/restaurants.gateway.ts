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
  DISH_UPDATED_EVENT,
  DishUpdatedEvent,
} from '../common/events/domain-events';

@WebSocketGateway({ namespace: '/restaurants' })
export class RestaurantsGateway {
  @WebSocketServer()
  server?: Server;

  @SubscribeMessage('join.restaurant')
  handleJoinRestaurant(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { restaurantId?: number },
  ): void {
    if (
      typeof payload?.restaurantId === 'number' &&
      Number.isInteger(payload.restaurantId) &&
      payload.restaurantId > 0
    ) {
      void client.join(`restaurant:${payload.restaurantId}`);
    }
  }

  @OnEvent(DISH_UPDATED_EVENT)
  handleDishUpdated(payload: DishUpdatedEvent): void {
    this.server
      ?.to(`restaurant:${payload.restaurantId}`)
      .emit('dish.updated', payload);
  }
}
