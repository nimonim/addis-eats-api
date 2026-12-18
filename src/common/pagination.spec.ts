import { paginate } from './pagination';

describe('paginate', () => {
  it('returns { items, total, page, pageSize } with default and custom bounds', () => {
    const data = [1, 2, 3, 4, 5];

    const first = paginate(data, {});
    expect(first).toEqual({
      items: [1, 2, 3, 4, 5],
      total: 5,
      page: 1,
      pageSize: 20,
    });

    const second = paginate(data, { page: 2, pageSize: 2 });
    expect(second).toEqual({
      items: [3, 4],
      total: 5,
      page: 2,
      pageSize: 2,
    });
  });
});
