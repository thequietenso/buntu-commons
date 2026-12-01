import { Module } from "@nestjs/common";
import { ResourcesService } from "./resources.service.js";
import { ResourcesController } from "./resources.controller.js";
import { LocationsController } from "../locations/locations.controller.js";
@Module({
  controllers: [ResourcesController, LocationsController],
  providers: [ResourcesService],
  exports: [ResourcesService],
})
export class ResourcesModule {}
