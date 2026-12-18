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
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Page, PageQueryDto } from '../common/pagination';
import { DishesService } from '../dishes/dishes.service';
import { DishDto } from '../dishes/dto/dish.dto';
import { CreateRestaurantDto } from './dto/create-restaurant.dto';
import { AREAS, Area, Restaurant } from './restaurant.types';
import { RestaurantsService } from './restaurants.service';

@ApiTags('restaurants')
@ApiBearerAuth()
@ApiSecurity('x-api-key')
@Controller('restaurants')
export class RestaurantsController {
  constructor(
    private readonly restaurantsService: RestaurantsService,
    private readonly dishesService: DishesService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List all restaurants, optionally filtered by area' })
  @ApiQuery({
    name: 'area',
    enum: AREAS,
    required: false,
    description: 'Filter restaurants by Addis Ababa neighborhood',
  })
  @ApiOkResponse({ description: 'List of matching restaurants returned.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  findAll(@Query('area') area?: Area): Restaurant[] {
    return this.restaurantsService.findAll(area);
  }

  @Get('open')
  @ApiOperation({ summary: 'List all currently open restaurants' })
  @ApiOkResponse({ description: 'List of open restaurants returned.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  findOpen(): Restaurant[] {
    return this.restaurantsService.findOpen();
  }

  @Public()
  @Get(':id/dishes')
  @ApiOperation({ summary: 'List paginated menu dishes for a restaurant' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ description: 'Paginated list of menu dishes returned.' })
  @ApiBadRequestResponse({ description: 'Restaurant ID or query parameters invalid.' })
  @ApiNotFoundResponse({ description: 'Restaurant with the given ID was not found.' })
  async findDishes(
    @Param('id', ParseIntPipe) id: number,
    @Query() q: PageQueryDto,
  ): Promise<Page<DishDto>> {
    await Promise.resolve(this.restaurantsService.findOne(id));
    return this.dishesService.findByRestaurant(id, q);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single restaurant by ID' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ description: 'Restaurant found and returned.' })
  @ApiBadRequestResponse({ description: 'Restaurant ID must be a valid integer.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiNotFoundResponse({ description: 'Restaurant with the given ID was not found.' })
  findOne(@Param('id', ParseIntPipe) id: number): Restaurant {
    return this.restaurantsService.findOne(id);
  }

  @Post()
  @Roles('staff')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new restaurant (staff only)' })
  @ApiCreatedResponse({ description: 'Restaurant successfully created.' })
  @ApiBadRequestResponse({ description: 'Validation failed for restaurant payload.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  @ApiForbiddenResponse({ description: 'Staff role required.' })
  create(@Body() dto: CreateRestaurantDto): Restaurant {
    return this.restaurantsService.create(dto);
  }
}
