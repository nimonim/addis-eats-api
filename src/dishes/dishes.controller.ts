import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { Dish } from './dish.types';
import { DishesService } from './dishes.service';
import { CreateDishDto } from './dto/create-dish.dto';

@ApiTags('dishes')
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
  findAll(
    @Query('restaurantId', new ParseIntPipe({ optional: true }))
    restaurantId?: number,
  ): Dish[] {
    return this.dishesService.findAll(restaurantId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single dish by ID' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ description: 'Dish found and returned.' })
  @ApiBadRequestResponse({ description: 'Dish ID must be a valid integer.' })
  @ApiNotFoundResponse({ description: 'Dish with the given ID was not found.' })
  findOne(@Param('id', ParseIntPipe) id: number): Dish {
    return this.dishesService.findOne(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new dish for a restaurant' })
  @ApiCreatedResponse({ description: 'Dish successfully created.' })
  @ApiBadRequestResponse({
    description: 'Validation failed or referenced restaurantId does not exist.',
  })
  create(@Body() dto: CreateDishDto): Dish {
    return this.dishesService.create(dto);
  }
}
