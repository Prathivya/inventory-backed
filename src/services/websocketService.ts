import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { verifyAccessToken } from '../utils/auth';
import { prisma } from '../config/database';
import { logger } from '../config/logger';
import { 
  WebSocketEvent, 
  StockUpdateEvent, 
  AlertCreatedEvent, 
  SaleRecordedEvent 
} from '../types';

interface AuthenticatedSocket extends Socket {
  userId?: number;
  storeId?: number;
  userEmail?: string;
}

export class WebSocketService {
  private io: SocketIOServer;
  private connectedUsers: Map<number, Set<string>> = new Map(); // storeId -> Set of socketIds

  constructor(server: HTTPServer) {
    this.io = new SocketIOServer(server, {
      cors: {
        origin: process.env.CORS_ORIGIN || "http://localhost:3000",
        methods: ["GET", "POST"],
        credentials: true,
      },
      transports: ['websocket', 'polling'],
    });

    this.setupMiddleware();
    this.setupEventHandlers();
  }

  /**
   * Setup authentication middleware
   */
  private setupMiddleware() {
    this.io.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const token = socket.handshake.auth?.token || socket.handshake.query?.token;
        
        if (!token) {
          return next(new Error('Authentication token required'));
        }

        // Verify JWT token
        const payload = verifyAccessToken(token as string);
        
        // Get user from database
        const user = await prisma.user.findFirst({
          where: {
            id: payload.sub,
            isActive: true,
          },
          include: {
            store: {
              select: {
                id: true,
                name: true,
                isActive: true,
              },
            },
          },
        });

        if (!user || !user.store?.isActive) {
          return next(new Error('Invalid or expired token'));
        }

        // Attach user info to socket
        socket.userId = user.id;
        socket.storeId = user.storeId;
        socket.userEmail = user.email;

        next();
      } catch (error) {
        logger.error('WebSocket authentication error:', error);
        next(new Error('Authentication failed'));
      }
    });
  }

  /**
   * Setup event handlers
   */
  private setupEventHandlers() {
    this.io.on('connection', (socket: AuthenticatedSocket) => {
      this.handleConnection(socket);
    });
  }

  /**
   * Handle new socket connection
   */
  private handleConnection(socket: AuthenticatedSocket) {
    const { userId, storeId, userEmail } = socket;
    
    if (!userId || !storeId) {
      socket.disconnect();
      return;
    }

    logger.info('WebSocket connection established', {
      socketId: socket.id,
      userId,
      storeId,
      userEmail,
    });

    // Add to store room
    const storeRoom = `store:${storeId}`;
    socket.join(storeRoom);

    // Track connected users
    if (!this.connectedUsers.has(storeId)) {
      this.connectedUsers.set(storeId, new Set());
    }
    this.connectedUsers.get(storeId)!.add(socket.id);

    // Send welcome message
    socket.emit('connected', {
      message: 'Connected to real-time updates',
      timestamp: new Date().toISOString(),
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      this.handleDisconnection(socket);
    });

    // Handle ping/pong for connection health
    socket.on('ping', () => {
      socket.emit('pong', { timestamp: new Date().toISOString() });
    });

    // Handle subscription to specific events
    socket.on('subscribe', (data: { events: string[] }) => {
      this.handleSubscription(socket, data.events);
    });

    socket.on('unsubscribe', (data: { events: string[] }) => {
      this.handleUnsubscription(socket, data.events);
    });
  }

  /**
   * Handle socket disconnection
   */
  private handleDisconnection(socket: AuthenticatedSocket) {
    const { userId, storeId, userEmail } = socket;

    logger.info('WebSocket connection closed', {
      socketId: socket.id,
      userId,
      storeId,
      userEmail,
    });

    // Remove from connected users
    if (storeId && this.connectedUsers.has(storeId)) {
      this.connectedUsers.get(storeId)!.delete(socket.id);
      
      // Clean up empty store sets
      if (this.connectedUsers.get(storeId)!.size === 0) {
        this.connectedUsers.delete(storeId);
      }
    }
  }

  /**
   * Handle event subscription
   */
  private handleSubscription(socket: AuthenticatedSocket, events: string[]) {
    events.forEach(event => {
      socket.join(`event:${event}`);
    });

    logger.debug('Socket subscribed to events', {
      socketId: socket.id,
      events,
    });
  }

  /**
   * Handle event unsubscription
   */
  private handleUnsubscription(socket: AuthenticatedSocket, events: string[]) {
    events.forEach(event => {
      socket.leave(`event:${event}`);
    });

    logger.debug('Socket unsubscribed from events', {
      socketId: socket.id,
      events,
    });
  }

  /**
   * Broadcast stock update event
   */
  public broadcastStockUpdate(storeId: number, data: StockUpdateEvent) {
    const event: WebSocketEvent = {
      event: 'stock_updated',
      data,
      timestamp: new Date().toISOString(),
    };

    this.io.to(`store:${storeId}`).emit('stock_updated', event);

    logger.debug('Stock update broadcasted', {
      storeId,
      productId: data.productId,
      change: data.change,
    });
  }

  /**
   * Broadcast alert created event
   */
  public broadcastAlertCreated(storeId: number, data: AlertCreatedEvent) {
    const event: WebSocketEvent = {
      event: 'alert_created',
      data,
      timestamp: new Date().toISOString(),
    };

    this.io.to(`store:${storeId}`).emit('alert_created', event);

    logger.debug('Alert created broadcasted', {
      storeId,
      alertId: data.alert.id,
      type: data.alert.type,
    });
  }

  /**
   * Broadcast sale recorded event
   */
  public broadcastSaleRecorded(storeId: number, data: SaleRecordedEvent) {
    const event: WebSocketEvent = {
      event: 'sale_recorded',
      data,
      timestamp: new Date().toISOString(),
    };

    this.io.to(`store:${storeId}`).emit('sale_recorded', event);

    logger.debug('Sale recorded broadcasted', {
      storeId,
      saleId: data.sale.id,
      totalAmount: data.sale.totalAmount,
    });
  }

  /**
   * Broadcast product updated event
   */
  public broadcastProductUpdated(storeId: number, data: {
    productId: number;
    changes: Record<string, any>;
    updatedBy: { id: number; name: string };
  }) {
    const event: WebSocketEvent = {
      event: 'product_updated',
      data: {
        ...data,
        timestamp: new Date().toISOString(),
      },
      timestamp: new Date().toISOString(),
    };

    this.io.to(`store:${storeId}`).emit('product_updated', event);

    logger.debug('Product updated broadcasted', {
      storeId,
      productId: data.productId,
      updatedBy: data.updatedBy.id,
    });
  }

  /**
   * Send notification to specific user
   */
  public sendNotificationToUser(userId: number, notification: {
    type: 'info' | 'success' | 'warning' | 'error';
    title: string;
    message: string;
    data?: any;
  }) {
    // Find all sockets for this user across all stores
    this.io.sockets.sockets.forEach((socket: AuthenticatedSocket) => {
      if (socket.userId === userId) {
        socket.emit('notification', {
          ...notification,
          timestamp: new Date().toISOString(),
        });
      }
    });

    logger.debug('Notification sent to user', {
      userId,
      type: notification.type,
      title: notification.title,
    });
  }

  /**
   * Get connected users count for a store
   */
  public getConnectedUsersCount(storeId: number): number {
    return this.connectedUsers.get(storeId)?.size || 0;
  }

  /**
   * Get all connected stores
   */
  public getConnectedStores(): number[] {
    return Array.from(this.connectedUsers.keys());
  }

  /**
   * Broadcast system maintenance message
   */
  public broadcastMaintenanceMessage(message: string, scheduledTime?: Date) {
    this.io.emit('system_maintenance', {
      message,
      scheduledTime: scheduledTime?.toISOString(),
      timestamp: new Date().toISOString(),
    });

    logger.info('Maintenance message broadcasted', { message });
  }

  /**
   * Get server statistics
   */
  public getStats() {
    const totalConnections = this.io.sockets.sockets.size;
    const storeConnections = Object.fromEntries(
      Array.from(this.connectedUsers.entries()).map(([storeId, sockets]) => [
        storeId,
        sockets.size,
      ])
    );

    return {
      totalConnections,
      connectedStores: this.connectedUsers.size,
      storeConnections,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Close all connections (for graceful shutdown)
   */
  public close() {
    logger.info('Closing WebSocket server...');
    this.io.close();
  }
}

// Singleton instance
let websocketService: WebSocketService | null = null;

export const initializeWebSocket = (server: HTTPServer): WebSocketService => {
  if (!websocketService) {
    websocketService = new WebSocketService(server);
  }
  return websocketService;
};

export const getWebSocketService = (): WebSocketService | null => {
  return websocketService;
};