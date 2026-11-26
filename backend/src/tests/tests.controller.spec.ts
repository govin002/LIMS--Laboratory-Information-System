import { Test, TestingModule } from '@nestjs/testing';
import { TestsController } from './tests.controller';
import { TestsService } from './tests.service';

const mockTestsService = {
  findAll: jest.fn(() => []),
  findActive: jest.fn(() => []),
  create: jest.fn((dto) => ({ id: 'test-id', ...dto })),
  update: jest.fn((id, dto) => ({ id, ...dto })),
  remove: jest.fn((id) => ({ id })),
  findAllParameters: jest.fn(() => []),
  createParameter: jest.fn((testId, dto) => ({
    id: 'param-id',
    testId,
    ...dto,
  })),
  updateParameter: jest.fn((id, dto) => ({ id, ...dto })),
  deleteParameter: jest.fn((id) => ({ id })),
};

describe('TestsController', () => {
  let controller: TestsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TestsController],
      providers: [
        {
          provide: TestsService,
          useValue: mockTestsService,
        },
      ],
    }).compile();

    controller = module.get<TestsController>(TestsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('findAll should return an array', async () => {
    expect(await controller.findAll()).toEqual([]);
    expect(mockTestsService.findAll).toHaveBeenCalled();
  });

  it('findActive should return an array', async () => {
    expect(await controller.findActive()).toEqual([]);
    expect(mockTestsService.findActive).toHaveBeenCalled();
  });
});
