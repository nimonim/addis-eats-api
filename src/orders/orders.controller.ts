import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiSecurity,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderResponseDto } from './dto/order-response.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { Order } from './order.types';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@ApiSecurity('x-api-key')
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'List all placed orders' })
  @ApiOkResponse({
    description: 'List of all orders returned.',
    type: [OrderResponseDto],
  })
  findAll(): Order[] {
    return this.ordersService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single order by ID' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({
    description: 'Order found and returned.',
    type: OrderResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Order ID must be a valid integer.' })
  @ApiNotFoundResponse({ description: 'Order with the given ID was not found.' })
  findOne(@Param('id', ParseIntPipe) id: number): Order {
    return this.ordersService.findOne(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new food delivery order' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Optional idempotency key to prevent duplicate order creation on retries',
  })
  @ApiCreatedResponse({
    description: 'Order created with server-calculated totalSantim.',
    type: OrderResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'Validation failed (TeleBirr phone, nested lines, scheduled time, or disallowed fields).',
  })
  @ApiNotFoundResponse({ description: 'Referenced restaurant does not exist.' })
  @ApiConflictResponse({ description: 'Referenced restaurant is currently closed.' })
  @ApiUnprocessableEntityResponse({
    description: 'One or more ordered dishes are not on the restaurant menu.',
  })
  create(
    @Body() dto: CreateOrderDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Order {
    return this.ordersService.create(dto, idempotencyKey);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Transition an order to a new delivery status' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({
    description: 'Order status successfully updated.',
    type: OrderResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid order ID or status value.' })
  @ApiNotFoundResponse({ description: 'Order with the given ID was not found.' })
  @ApiConflictResponse({ description: 'Requested status transition is not permitted.' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOrderStatusDto,
  ): Order {
    return this.ordersService.updateStatus(id, dto.status);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an active order if transition is permitted' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({
    description: 'Order successfully cancelled.',
    type: OrderResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Order ID must be a valid integer.' })
  @ApiNotFoundResponse({ description: 'Order with the given ID was not found.' })
  @ApiConflictResponse({ description: 'Order cannot be cancelled from its current status.' })
  cancel(@Param('id', ParseIntPipe) id: number): Order {
    return this.ordersService.updateStatus(id, 'CANCELLED');
  }
}
