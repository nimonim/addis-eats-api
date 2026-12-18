import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { CheckPolicy } from './decorators/check-policy.decorator';
import { CurrentDish } from './decorators/current-dish.decorator';
import { Dish } from './dish.types';
import { DishesService } from './dishes.service';
import { CreateDishDto } from './dto/create-dish.dto';
import { DishDto } from './dto/dish.dto';
import { UpdateDishDto } from './dto/update-dish.dto';
import { DishPolicyGuard } from './guards/dish-policy.guard';

@ApiTags('dishes')
@ApiBearerAuth()
@ApiSecurity('x-api-key')
@Controller('dishes')
export class DishesController {
  constructor(private readonly dishesService: DishesService) {}

  @Get()
  @ApiOperation({ summary: 'List all dishes, optionally filtered by restaurant ID' })
  @ApiQuery({
    name: 'restaurantId',
    type: Number,
    required: false,
    description: 'Filter dishes belonging to a specific restaurant ID',
  })
  @ApiOkResponse({ description: 'List of matching dishes returned.' })
  @ApiBadRequestResponse({ description: 'restaurantId query parameter must be an integer.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  findAll(
    @Query('restaurantId', new ParseIntPipe({ optional: true }))
    restaurantId?: number,
  ): Dish[] {
    return this.dishesService.findAll(restaurantId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single dish by ID' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ description: 'Dish found and returned.', type: DishDto })
  @ApiBadRequestResponse({ description: 'Dish ID must be a valid integer.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiNotFoundResponse({ description: 'Dish with the given ID was not found.' })
  findOne(@Param('id', ParseIntPipe) id: number): Dish {
    return this.dishesService.findOne(id);
  }

  @Post()
  @Roles('staff')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new dish for a restaurant (staff only)' })
  @ApiCreatedResponse({ description: 'Dish successfully created.', type: DishDto })
  @ApiBadRequestResponse({
    description: 'Validation failed or referenced restaurantId does not exist.',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiForbiddenResponse({ description: 'Staff role required.' })
  create(@Body() dto: CreateDishDto): Dish {
    return this.dishesService.create(dto);
  }

  @Patch(':id')
  @Roles('restaurant', 'staff')
  @UseGuards(DishPolicyGuard)
  @CheckPolicy('manage')
  @ApiOperation({ summary: 'Update a dish (owning restaurant or staff)' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ description: 'Dish successfully updated.', type: DishDto })
  @ApiBadRequestResponse({ description: 'Validation failed (e.g. disallowed restaurantId).' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiForbiddenResponse({ description: 'Insufficient policy permissions for this dish.' })
  @ApiNotFoundResponse({ description: 'Dish with the given ID was not found.' })
  update(
    @CurrentDish() dish: Dish,
    @Body() dto: UpdateDishDto,
  ): DishDto {
    return this.dishesService.update(dish, dto);
  }
}
