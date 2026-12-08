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
import { CreateRestaurantDto } from './dto/create-restaurant.dto';
import { AREAS, Area, Restaurant } from './restaurant.types';
import { RestaurantsService } from './restaurants.service';

@ApiTags('restaurants')
@ApiSecurity('x-api-key')
@Controller('restaurants')
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Get()
  @ApiOperation({ summary: 'List all restaurants, optionally filtered by area' })
  @ApiQuery({
    name: 'area',
    enum: AREAS,
    required: false,
    description: 'Filter restaurants by Addis Ababa neighborhood',
  })
  @ApiOkResponse({ description: 'List of matching restaurants returned.' })
  findAll(@Query('area') area?: Area): Restaurant[] {
    return this.restaurantsService.findAll(area);
  }

  @Get('open')
  @ApiOperation({ summary: 'List all currently open restaurants' })
  @ApiOkResponse({ description: 'List of open restaurants returned.' })
  findOpen(): Restaurant[] {
    return this.restaurantsService.findOpen();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single restaurant by ID' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ description: 'Restaurant found and returned.' })
  @ApiBadRequestResponse({ description: 'Restaurant ID must be a valid integer.' })
  @ApiNotFoundResponse({ description: 'Restaurant with the given ID was not found.' })
  findOne(@Param('id', ParseIntPipe) id: number): Restaurant {
    return this.restaurantsService.findOne(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new restaurant' })
  @ApiCreatedResponse({ description: 'Restaurant successfully created.' })
  @ApiBadRequestResponse({ description: 'Validation failed for restaurant payload.' })
  create(@Body() dto: CreateRestaurantDto): Restaurant {
    return this.restaurantsService.create(dto);
  }
}
