import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthenticatedUser } from '../users/user.types';
import { CreateSupportMessageDto } from './dto/create-support-message.dto';
import { SupportMessage } from './support-message.types';
import { SupportMessagesService } from './support-messages.service';

@ApiTags('support-messages')
@ApiBearerAuth()
@Controller('support-messages')
export class SupportMessagesController {
  constructor(
    private readonly supportMessagesService: SupportMessagesService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Submit a customer support message for async categorization',
  })
  @ApiCreatedResponse({
    description: 'Support message accepted with initial category null.',
  })
  @ApiBadRequestResponse({ description: 'Validation failed for support message.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  create(
    @Body() dto: CreateSupportMessageDto,
    @CurrentUser() user: AuthenticatedUser,
  ): SupportMessage {
    return this.supportMessagesService.create(dto, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Retrieve a support message and its category status' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ description: 'Support message found and returned.' })
  @ApiNotFoundResponse({ description: 'Support message not found.' })
  @ApiUnauthorizedResponse({ description: 'Authentication required.' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): SupportMessage {
    return this.supportMessagesService.findOne(id, user);
  }
}
