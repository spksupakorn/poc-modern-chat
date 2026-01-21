import { Container } from 'inversify';
import { TYPES } from './types';

// Infrastructure
import { Logger } from '@infrastructure/logging/Logger';
import { Config } from '@infrastructure/config/Config';
import { RedisClient } from '@infrastructure/database/redis/RedisClient';
import { PostgresClient } from '@infrastructure/database/postgres/PostgresClient';
import { ScyllaClient } from '@infrastructure/database/scylla/ScyllaClient';
import { KafkaProducer } from '@infrastructure/messaging/kafka/KafkaProducer';
import { KafkaConsumer } from '@infrastructure/messaging/kafka/KafkaConsumer';

// Repositories
import { UserRepository } from '@infrastructure/database/postgres/repositories/UserRepository';
import { RoomRepository } from '@infrastructure/database/postgres/repositories/RoomRepository';
import { MessageRepository } from '@infrastructure/database/scylla/repositories/MessageRepository';
import { PresenceRepository } from '@infrastructure/database/redis/repositories/PresenceRepository';

// Services
import { AuthService } from '@application/services/AuthService';
import { UserService } from '@application/services/UserService';
import { RoomService } from '@application/services/RoomService';
import { MessageService } from '@application/services/MessageService';
import { PresenceService } from '@application/services/PresenceService';
import { NotificationService } from '@application/services/NotificationService';

// Use Cases
import { LoginUseCase } from '@application/use-cases/auth/LoginUseCase';
import { RegisterUseCase } from '@application/use-cases/auth/RegisterUseCase';
import { CreateRoomUseCase } from '@application/use-cases/room/CreateRoomUseCase';
import { JoinRoomUseCase } from '@application/use-cases/room/JoinRoomUseCase';
import { SendMessageUseCase } from '@application/use-cases/message/SendMessageUseCase';
import { EditMessageUseCase } from '@application/use-cases/message/EditMessageUseCase';
import { GetMessagesUseCase } from '@application/use-cases/message/GetMessagesUseCase';
import { GetRoomsUseCase } from '@application/use-cases/room/GetRoomsUseCase';
import { UpdatePresenceUseCase } from '@application/use-cases/presence/UpdatePresenceUseCase';
import { GetOnlineUsersUseCase } from '@application/use-cases/presence/GetOnlineUsersUseCase';

// Socket
import { SocketService } from '@infrastructure/socket/SocketService';
import { SocketController } from '@presentation/socket/SocketController';

// HTTP Controllers
import { AuthController } from '@presentation/http/controllers/AuthController';
import { RoomController } from '@presentation/http/controllers/RoomController';
import { MessageController } from '@presentation/http/controllers/MessageController';
import { UserController } from '@presentation/http/controllers/UserController';

const container = new Container();

// Bind Infrastructure
container.bind(TYPES.Logger).to(Logger).inSingletonScope();
container.bind(TYPES.Config).to(Config).inSingletonScope();
container.bind(TYPES.RedisClient).to(RedisClient).inSingletonScope();
container.bind(TYPES.PostgresClient).to(PostgresClient).inSingletonScope();
container.bind(TYPES.ScyllaClient).to(ScyllaClient).inSingletonScope();
container.bind(TYPES.KafkaProducer).to(KafkaProducer).inSingletonScope();
container.bind(TYPES.KafkaConsumer).to(KafkaConsumer).inSingletonScope();

// Bind Repositories
container.bind(TYPES.UserRepository).to(UserRepository).inSingletonScope();
container.bind(TYPES.RoomRepository).to(RoomRepository).inSingletonScope();
container.bind(TYPES.MessageRepository).to(MessageRepository).inSingletonScope();
container.bind(TYPES.PresenceRepository).to(PresenceRepository).inSingletonScope();

// Bind Services
container.bind(TYPES.AuthService).to(AuthService).inSingletonScope();
container.bind(TYPES.UserService).to(UserService).inSingletonScope();
container.bind(TYPES.RoomService).to(RoomService).inSingletonScope();
container.bind(TYPES.MessageService).to(MessageService).inSingletonScope();
container.bind(TYPES.PresenceService).to(PresenceService).inSingletonScope();
container.bind(TYPES.NotificationService).to(NotificationService).inSingletonScope();

// Bind Use Cases
container.bind(TYPES.LoginUseCase).to(LoginUseCase);
container.bind(TYPES.RegisterUseCase).to(RegisterUseCase);
container.bind(TYPES.CreateRoomUseCase).to(CreateRoomUseCase);
container.bind(TYPES.JoinRoomUseCase).to(JoinRoomUseCase);
container.bind(TYPES.SendMessageUseCase).to(SendMessageUseCase);
container.bind(TYPES.EditMessageUseCase).to(EditMessageUseCase);
container.bind(TYPES.GetMessagesUseCase).to(GetMessagesUseCase);
container.bind(TYPES.GetRoomsUseCase).to(GetRoomsUseCase);
container.bind(TYPES.UpdatePresenceUseCase).to(UpdatePresenceUseCase);
container.bind(TYPES.GetOnlineUsersUseCase).to(GetOnlineUsersUseCase);

// Bind Socket
container.bind(TYPES.SocketService).to(SocketService).inSingletonScope();
container.bind(TYPES.SocketController).to(SocketController).inSingletonScope();

// Bind HTTP Controllers
container.bind(TYPES.AuthController).to(AuthController);
container.bind(TYPES.RoomController).to(RoomController);
container.bind(TYPES.MessageController).to(MessageController);
container.bind(TYPES.UserController).to(UserController);

export { container };
