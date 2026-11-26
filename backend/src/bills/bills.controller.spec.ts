import { Test, TestingModule } from '@nestjs/testing';
import { BillsController } from './bills.controller';
import { BillsService } from './bills.service';

const mockBillsService = {
  create: jest.fn((dto) => {
    return { id: 'test-id', ...dto };
  }),
  findAll: jest.fn(() => []),
  countAll: jest.fn(() => 0),
  findOne: jest.fn((id) => ({ id })),
  updateStatus: jest.fn((id, status) => ({ id, status })),
  collectSample: jest.fn((itemId) => ({ id: itemId, status: 'collected' })),
  undoCollection: jest.fn((itemId) => ({ id: itemId, status: 'pending' })),
};

describe('BillsController', () => {
  let controller: BillsController;
  let service: BillsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BillsController],
      providers: [
        {
          provide: BillsService,
          useValue: mockBillsService,
        },
      ],
    }).compile();

    controller = module.get<BillsController>(BillsController);
    service = module.get<BillsService>(BillsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('findAll should return an array', async () => {
    expect(await controller.findAll()).toEqual([]);
    expect(service.findAll).toHaveBeenCalled();
  });

  it('findAll exposes the total in X-Total-Count (body stays an array)', async () => {
    mockBillsService.countAll.mockReturnValueOnce(250);
    const res = { setHeader: jest.fn() } as any;
    const body = await controller.findAll(
      '1',
      '200',
      'true',
      undefined,
      undefined,
      undefined,
      undefined,
      res,
    );
    expect(Array.isArray(body)).toBe(true);
    expect(res.setHeader).toHaveBeenCalledWith('X-Total-Count', '250');
  });

  it('findOne should return a bill', async () => {
    expect(await controller.findOne('1')).toEqual({ id: '1' });
    expect(service.findOne).toHaveBeenCalledWith('1');
  });

  it('updateStatus should update bill status', async () => {
    await controller.updateStatus('1', 'paid');
    expect(service.updateStatus).toHaveBeenCalledWith('1', 'paid', undefined);
  });
});
