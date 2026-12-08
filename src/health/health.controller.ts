import { Controller, Get } from '@nestjs/common';
import { ApiExcludeEndpoint, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';

@ApiTags('health')
@Controller('health')
export class HealthController {
  @Public()
  @Get()
  @ApiOperation({ summary: 'Health check endpoint' })
  @ApiOkResponse({ description: 'Service is healthy.' })
  check(): { status: string } {
    return { status: 'ok' };
  }

  @Public()
  @Get('boom')
  @ApiExcludeEndpoint()
  boom(): never {
    throw new Error('Simulated unhandled internal error with sensitive stack');
  }
}
