// Dependency Injection Types
export const TYPES = {
  // Infrastructure
  Logger: Symbol.for('Logger'),
  Config: Symbol.for('Config'),
  RedisClient: Symbol.for('RedisClient'),
  PostgresClient: Symbol.for('PostgresClient'),
  ScyllaClient: Symbol.for('ScyllaClient'),
  KafkaProducer: Symbol.for('KafkaProducer'),
  KafkaConsumer: Symbol.for('KafkaConsumer'),
  
  // Repositories
  UserRepository: Symbol.for('UserRepository'),
  RoomRepository: Symbol.for('RoomRepository'),
  MessageRepository: Symbol.for('MessageRepository'),
  PresenceRepository: Symbol.for('PresenceRepository'),
  
  // Services
  AuthService: Symbol.for('AuthService'),
  UserService: Symbol.for('UserService'),
  RoomService: Symbol.for('RoomService'),
  MessageService: Symbol.for('MessageService'),
  PresenceService: Symbol.for('PresenceService'),
  NotificationService: Symbol.for('NotificationService'),
  
  // Use Cases
  LoginUseCase: Symbol.for('LoginUseCase'),
  RegisterUseCase: Symbol.for('RegisterUseCase'),
  CreateRoomUseCase: Symbol.for('CreateRoomUseCase'),
  JoinRoomUseCase: Symbol.for('JoinRoomUseCase'),
  SendMessageUseCase: Symbol.for('SendMessageUseCase'),
  EditMessageUseCase: Symbol.for('EditMessageUseCase'),
  GetMessagesUseCase: Symbol.for('GetMessagesUseCase'),
  GetRoomsUseCase: Symbol.for('GetRoomsUseCase'),
  UpdatePresenceUseCase: Symbol.for('UpdatePresenceUseCase'),
  GetOnlineUsersUseCase: Symbol.for('GetOnlineUsersUseCase'),
  
  // Socket
  SocketService: Symbol.for('SocketService'),
  SocketController: Symbol.for('SocketController'),
  
  // HTTP
  AuthController: Symbol.for('AuthController'),
  RoomController: Symbol.for('RoomController'),
  MessageController: Symbol.for('MessageController'),
  UserController: Symbol.for('UserController'),
};
