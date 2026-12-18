import { Server } from 'socket.io';
import { OrderStatusChangedEvent } from '../common/events/domain-events';
import { OrdersGateway } from './orders.gateway';

describe('OrdersGateway', () => {
  it('pushes order.status event strictly to room order:${orderId}', () => {
    const gateway = new OrdersGateway();
    const roomEmit = jest.fn();
    const toMock = jest.fn().mockReturnValue({ emit: roomEmit });
    const globalEmit = jest.fn();

    gateway.server = {
      to: toMock,
      emit: globalEmit,
    } as unknown as Server;

    const payload: OrderStatusChangedEvent = {
      orderId: 77,
      from: 'PREPARING',
      to: 'ON_THE_WAY',
      customerId: 1,
      courierId: 3,
    };

    gateway.handleOrderStatusChanged(payload);

    expect(toMock).toHaveBeenCalledWith('order:77');
    expect(roomEmit).toHaveBeenCalledWith('order.status', payload);
    expect(globalEmit).not.toHaveBeenCalled();
  });
});
