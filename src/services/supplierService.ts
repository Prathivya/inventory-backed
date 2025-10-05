import { prisma } from '../config/database';
import { ValidationError, NotFoundError } from '../types';
import { logger } from '../config/logger';

interface SupplierCreateData {
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
}

interface SupplierUpdateData {
  name?: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
}

export class SupplierService {
  /**
   * Get all suppliers for a store
   */
  async getSuppliers(storeId: number) {
    const suppliers = await prisma.supplier.findMany({
      where: { storeId, isActive: true },
      include: {
        _count: {
          select: { products: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    return suppliers.map(supplier => ({
      id: supplier.id,
      name: supplier.name,
      contactPerson: supplier.contactPerson,
      email: supplier.email,
      phone: supplier.phone,
      address: supplier.address,
      productCount: supplier._count.products,
      isActive: supplier.isActive,
      createdAt: supplier.createdAt.toISOString(),
    }));
  }

  /**
   * Get supplier by ID
   */
  async getSupplierById(supplierId: number, storeId: number) {
    const supplier = await prisma.supplier.findFirst({
      where: { id: supplierId, storeId, isActive: true },
      include: {
        products: {
          select: {
            id: true,
            name: true,
            sku: true,
            currentStock: true,
          },
          where: { isActive: true },
          orderBy: { name: 'asc' },
        },
        _count: {
          select: { products: true },
        },
      },
    });

    if (!supplier) {
      throw new NotFoundError('Supplier not found');
    }

    return {
      id: supplier.id,
      name: supplier.name,
      contactPerson: supplier.contactPerson,
      email: supplier.email,
      phone: supplier.phone,
      address: supplier.address,
      productCount: supplier._count.products,
      products: supplier.products,
      isActive: supplier.isActive,
      createdAt: supplier.createdAt.toISOString(),
      updatedAt: supplier.updatedAt.toISOString(),
    };
  }

  /**
   * Create new supplier
   */
  async createSupplier(storeId: number, supplierData: SupplierCreateData) {
    const { name, contactPerson, email, phone, address } = supplierData;

    // Check if supplier name already exists in the store
    const existingSupplier = await prisma.supplier.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        storeId,
        isActive: true,
      },
    });

    if (existingSupplier) {
      throw new ValidationError('Supplier name already exists');
    }

    // Check if email already exists (if provided)
    if (email) {
      const existingEmail = await prisma.supplier.findFirst({
        where: {
          email: { equals: email, mode: 'insensitive' },
          storeId,
          isActive: true,
        },
      });

      if (existingEmail) {
        throw new ValidationError('Supplier email already exists');
      }
    }

    const supplier = await prisma.supplier.create({
      data: {
        name,
        contactPerson,
        email,
        phone,
        address,
        storeId,
      },
    });

    logger.info('Supplier created', {
      supplierId: supplier.id,
      name: supplier.name,
      storeId,
    });

    return {
      id: supplier.id,
      name: supplier.name,
      contactPerson: supplier.contactPerson,
      email: supplier.email,
      phone: supplier.phone,
      address: supplier.address,
      createdAt: supplier.createdAt.toISOString(),
    };
  }

  /**
   * Update supplier
   */
  async updateSupplier(supplierId: number, storeId: number, updateData: SupplierUpdateData) {
    const supplier = await prisma.supplier.findFirst({
      where: { id: supplierId, storeId, isActive: true },
    });

    if (!supplier) {
      throw new NotFoundError('Supplier not found');
    }

    // Check if new name conflicts with existing supplier
    if (updateData.name && updateData.name !== supplier.name) {
      const existingSupplier = await prisma.supplier.findFirst({
        where: {
          name: { equals: updateData.name, mode: 'insensitive' },
          storeId,
          isActive: true,
          id: { not: supplierId },
        },
      });

      if (existingSupplier) {
        throw new ValidationError('Supplier name already exists');
      }
    }

    // Check if new email conflicts with existing supplier
    if (updateData.email && updateData.email !== supplier.email) {
      const existingEmail = await prisma.supplier.findFirst({
        where: {
          email: { equals: updateData.email, mode: 'insensitive' },
          storeId,
          isActive: true,
          id: { not: supplierId },
        },
      });

      if (existingEmail) {
        throw new ValidationError('Supplier email already exists');
      }
    }

    const updatedSupplier = await prisma.supplier.update({
      where: { id: supplierId },
      data: {
        ...updateData,
        updatedAt: new Date(),
      },
    });

    logger.info('Supplier updated', {
      supplierId,
      storeId,
    });

    return {
      id: updatedSupplier.id,
      name: updatedSupplier.name,
      contactPerson: updatedSupplier.contactPerson,
      email: updatedSupplier.email,
      phone: updatedSupplier.phone,
      address: updatedSupplier.address,
      updatedAt: updatedSupplier.updatedAt.toISOString(),
    };
  }

  /**
   * Delete supplier (soft delete)
   */
  async deleteSupplier(supplierId: number, storeId: number) {
    const supplier = await prisma.supplier.findFirst({
      where: { id: supplierId, storeId, isActive: true },
      include: {
        _count: {
          select: { products: { where: { isActive: true } } },
        },
      },
    });

    if (!supplier) {
      throw new NotFoundError('Supplier not found');
    }

    if (supplier._count.products > 0) {
      throw new ValidationError('Cannot delete supplier with existing products');
    }

    await prisma.supplier.update({
      where: { id: supplierId },
      data: {
        isActive: false,
        updatedAt: new Date(),
      },
    });

    logger.info('Supplier deleted', {
      supplierId,
      name: supplier.name,
      storeId,
    });

    return { supplierId };
  }

  /**
   * Reactivate supplier
   */
  async reactivateSupplier(supplierId: number, storeId: number) {
    const supplier = await prisma.supplier.findFirst({
      where: { id: supplierId, storeId, isActive: false },
    });

    if (!supplier) {
      throw new NotFoundError('Inactive supplier not found');
    }

    // Check if name conflicts with existing active supplier
    const existingSupplier = await prisma.supplier.findFirst({
      where: {
        name: { equals: supplier.name, mode: 'insensitive' },
        storeId,
        isActive: true,
        id: { not: supplierId },
      },
    });

    if (existingSupplier) {
      throw new ValidationError('Cannot reactivate: Supplier name already exists');
    }

    const reactivatedSupplier = await prisma.supplier.update({
      where: { id: supplierId },
      data: {
        isActive: true,
        updatedAt: new Date(),
      },
    });

    logger.info('Supplier reactivated', {
      supplierId,
      name: supplier.name,
      storeId,
    });

    return {
      id: reactivatedSupplier.id,
      name: reactivatedSupplier.name,
      isActive: reactivatedSupplier.isActive,
    };
  }

  /**
   * Get inactive suppliers
   */
  async getInactiveSuppliers(storeId: number) {
    const suppliers = await prisma.supplier.findMany({
      where: { storeId, isActive: false },
      select: {
        id: true,
        name: true,
        contactPerson: true,
        email: true,
        phone: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    });

    return suppliers.map(supplier => ({
      ...supplier,
      updatedAt: supplier.updatedAt.toISOString(),
    }));
  }
}