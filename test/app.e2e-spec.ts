import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Dish } from '../src/dishes/dish.types';
import { Restaurant } from '../src/restaurants/restaurant.types';

interface ErrorBody {
  statusCode: number;
  message: string | string[];
}

describe('Addis Eats API (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<INestApplication<App>>();
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/restaurants returns all seeded restaurants', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/restaurants')
      .expect(200);
    const body = res.body as Restaurant[];
    expect(body).toHaveLength(4);
  });

  it('GET /api/restaurants?area=Bole filters restaurants by area', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/restaurants?area=Bole')
      .expect(200);
    const body = res.body as Restaurant[];
    expect(body.length).toBeGreaterThan(0);
    expect(body.every((r) => r.area === 'Bole')).toBe(true);
  });

  it('GET /api/restaurants/open returns only open restaurants', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/restaurants/open')
      .expect(200);
    const body = res.body as Restaurant[];
    expect(body.length).toBeGreaterThan(0);
    expect(body.every((r) => r.isOpen)).toBe(true);
  });

  it('GET /api/restaurants/1 returns restaurant 1', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/restaurants/1')
      .expect(200);
    const body = res.body as Restaurant;
    expect(body.id).toBe(1);
  });

  it('GET /api/restaurants/99 returns 404 with JSON statusCode and message', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/restaurants/99')
      .expect(404);
    const body = res.body as ErrorBody;
    expect(body.statusCode).toBe(404);
    expect(typeof body.message).toBe('string');
  });

  it('POST /api/restaurants creates a restaurant with 201 and auto-increments ID', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/restaurants')
      .send({
        name: 'Totot Traditional Restaurant',
        area: 'Megenagna',
        isOpen: true,
      })
      .expect(201);
    const body = res.body as Restaurant;
    expect(body).toEqual({
      id: 5,
      name: 'Totot Traditional Restaurant',
      area: 'Megenagna',
      isOpen: true,
    });
  });

  it('POST /api/restaurants with invalid area returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/restaurants')
      .send({
        name: 'Adama Kitchen',
        area: 'Adama',
        isOpen: true,
      })
      .expect(400);
    const body = res.body as ErrorBody;
    expect(body.statusCode).toBe(400);
  });

  it('GET /api/dishes returns all 8 seeded dishes', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/dishes')
      .expect(200);
    const body = res.body as Dish[];
    expect(body).toHaveLength(8);
  });

  it('GET /api/dishes?restaurantId=1 filters dishes by restaurantId', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/dishes?restaurantId=1')
      .expect(200);
    const body = res.body as Dish[];
    expect(body.length).toBeGreaterThan(0);
    expect(body.every((d) => d.restaurantId === 1)).toBe(true);
  });

  it('GET /api/dishes/1 returns dish 1', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/dishes/1')
      .expect(200);
    const body = res.body as Dish;
    expect(body.id).toBe(1);
  });

  it('GET /api/dishes/99 returns 404 with JSON statusCode and message', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/dishes/99')
      .expect(404);
    const body = res.body as ErrorBody;
    expect(body.statusCode).toBe(404);
    expect(typeof body.message).toBe('string');
  });

  it('POST /api/dishes creates a dish with 201 and auto-increments ID', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/dishes')
      .send({
        name: 'Special Tibs',
        priceSantim: 38000,
        restaurantId: 1,
      })
      .expect(201);
    const body = res.body as Dish;
    expect(body).toEqual({
      id: 9,
      name: 'Special Tibs',
      priceSantim: 38000,
      restaurantId: 1,
    });
  });

  it('POST /api/dishes with non-existent restaurantId returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/dishes')
      .send({
        name: 'Ghost Dish',
        priceSantim: 15000,
        restaurantId: 99,
      })
      .expect(400);
    const body = res.body as ErrorBody;
    expect(body.statusCode).toBe(400);
    expect(typeof body.message).toBe('string');
  });

  it('POST /api/dishes fails validation when priceSantim < 1', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/dishes')
      .send({
        name: 'Free Dish',
        priceSantim: 0,
        restaurantId: 1,
      })
      .expect(400);
    const body = res.body as ErrorBody;
    expect(body.statusCode).toBe(400);
  });

  it('POST /api/dishes accepts a newly created restaurantId', async () => {
    const createdRestaurant = await request(app.getHttpServer())
      .post('/api/restaurants')
      .send({
        name: 'Addis Kitchen',
        area: 'Piassa',
      })
      .expect(201);
    const restaurant = createdRestaurant.body as Restaurant;
    expect(restaurant.id).toBe(5);
    expect(restaurant.isOpen).toBe(true);

    const createdDish = await request(app.getHttpServer())
      .post('/api/dishes')
      .send({
        name: 'Chechebsa',
        priceSantim: 18000,
        restaurantId: restaurant.id,
      })
      .expect(201);
    const dish = createdDish.body as Dish;
    expect(dish.restaurantId).toBe(5);
    expect(dish.id).toBe(9);
  });
});
