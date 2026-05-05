import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
  Body,
  Param,
  NotFoundException,
} from '@nestjs/common';
import { TreeService } from './tree.service';
import { CreateFileDto, CreateFolderDto, UpdateFileDto, RenameDto } from '@docpoint/shared';

@Controller('api')
export class TreeController {
  constructor(private readonly treeService: TreeService) {}

  @Get('tree')
  getTree() {
    return this.treeService.getTree();
  }

  @Post('files')
  createFile(@Body() dto: CreateFileDto) {
    return this.treeService.createFile(dto);
  }

  @Get('files/:id')
  async getFile(@Param('id') id: string) {
    const file = await this.treeService.getFile(id);
    if (!file) throw new NotFoundException('File not found');
    return file;
  }

  @Put('files/:id')
  updateFile(@Param('id') id: string, @Body() dto: UpdateFileDto) {
    return this.treeService.updateFileContent(id, dto);
  }

  @Delete('files/:id')
  deleteFile(@Param('id') id: string) {
    return this.treeService.deleteFile(id);
  }

  @Patch('files/:id/rename')
  renameFile(@Param('id') id: string, @Body() dto: RenameDto) {
    return this.treeService.renameFile(id, dto);
  }

  @Post('folders')
  createFolder(@Body() dto: CreateFolderDto) {
    return this.treeService.createFolder(dto);
  }

  @Delete('folders/:id')
  deleteFolder(@Param('id') id: string) {
    return this.treeService.deleteFolder(id);
  }

  @Patch('folders/:id/rename')
  renameFolder(@Param('id') id: string, @Body() dto: RenameDto) {
    return this.treeService.renameFolder(id, dto);
  }
}
