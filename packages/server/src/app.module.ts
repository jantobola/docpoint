import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { TreeModule } from './tree/tree.module';
import { CollaborationModule } from './collaboration/collaboration.module';

@Module({
  imports: [DatabaseModule, TreeModule, CollaborationModule],
})
export class AppModule {}
