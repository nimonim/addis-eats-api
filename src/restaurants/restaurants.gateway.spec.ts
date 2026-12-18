import { Server } from 'socket.io';
import { DishUpdatedEvent } from '../common/events/domain-events';
import { RestaurantsGateway } from './restaurants.gateway';

describe('RestaurantsGateway', () => {
  it('emits dish.updated strictly to room restaurant:${restaurantId}', () => {
    const gateway = new RestaurantsGateway();
    const roomEmit = jest.fn();
    const toMock = jest.fn().mockReturnValue({ emit: roomEmit });
    const globalEmit = jest.fn();

    gateway.server = {
      to: toMock,
      emit: globalEmit,
    } as unknown as Server;

    const payload: DishUpdatedEvent = {
      dishId: 4,
      restaurantId: 2,
      priceSantim: 26500,
      available: false,
    };

    gateway.handleDishUpdated(payload);

    expect(toMock).toHaveBeenCalledWith('restaurant:2');
    expect(roomEmit).toHaveBeenCalledWith('dish.updated', payload);
    expect(globalEmit).not.toHaveBeenCalled();
  });
});
