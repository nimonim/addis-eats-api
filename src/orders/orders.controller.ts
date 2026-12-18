import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Page, PageQueryDto, paginate } from '../common/pagination';
import { AuthenticatedUser } from '../users/user.types';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderResponseDto } from './dto/order-response.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { Order } from './order.types';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@ApiBearerAuth()
@ApiSecurity('x-api-key')
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'List paginated orders visible to the authenticated user' })
  @ApiOkResponse({
    description: 'Paginated list of orders returned.',
    type: Page,
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PageQueryDto,
  ): Page<Order> {
    return paginate(this.ordersService.findAll(user), query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single order by ID' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({
    description: 'Order found and returned.',
    type: OrderResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Order ID must be a valid integer.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiNotFoundResponse({ description: 'Order with the given ID was not found.' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Order {
    return this.ordersService.findOne(id, user);
  }

  @Post()
  @Roles('customer', 'staff')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new food delivery order' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description:
      'Optional idempotency key to prevent duplicate order creation on retries',
  })
  @ApiCreatedResponse({
    description: 'Order created with server-calculated totalSantim.',
    type: OrderResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'Validation failed (TeleBirr phone, nested lines, scheduled time, or disallowed fields).',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiForbiddenResponse({ description: 'Only customers and staff can create orders.' })
  @ApiNotFoundResponse({ description: 'Referenced restaurant does not exist.' })
  @ApiConflictResponse({ description: 'Referenced restaurant is currently closed.' })
  @ApiUnprocessableEntityResponse({
    description: 'One or more ordered dishes are not on the restaurant menu.',
  })
  create(
    @Body() dto: CreateOrderDto,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Order {
    return this.ordersService.create(dto, idempotencyKey, user);
  }

  @Patch(':id/status')
  @Roles('restaurant', 'courier', 'customer', 'staff')
  @ApiOperation({ summary: 'Transition an order to a new delivery status per role rules' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({
    description: 'Order status successfully updated.',
    type: OrderResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid order ID or status value.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiForbiddenResponse({ description: 'Staff role required.' })
  @ApiNotFoundResponse({ description: 'Order with the given ID was not found.' })
  @ApiConflictResponse({ description: 'Requested status transition is not permitted.' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Order {
    return this.ordersService.updateStatus(id, dto.status, user);
  }

  @Post(':id/cancel')
  @Roles('customer', 'restaurant', 'staff')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an active order if transition is permitted' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({
    description: 'Order successfully cancelled.',
    type: OrderResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Order ID must be a valid integer.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiForbiddenResponse({ description: 'Insufficient permissions to cancel order.' })
  @ApiNotFoundResponse({ description: 'Order with the given ID was not found.' })
  @ApiConflictResponse({ description: 'Order cannot be cancelled from its current status.' })
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Order {
    return this.ordersService.updateStatus(id, 'CANCELLED', user);
  }

  @Delete(':id')
  @Roles('customer', 'staff')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a PENDING order as owner, or delete/cancel as staff' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({
    description: 'Order cancelled successfully.',
    type: OrderResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Order ID must be a valid integer.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiForbiddenResponse({ description: 'Customers cannot delete non-owned or non-pending orders.' })
  @ApiNotFoundResponse({ description: 'Order with the given ID was not found.' })
  @ApiConflictResponse({ description: 'Order cannot be cancelled from its current status.' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Order {
    return this.ordersService.deleteOrCancel(id, user);
  }
}
