import { prisma } from '../config/database';
import { ValidationError, NotFoundError } from '../types';
import { logger } from '../config/logger';

export class CategoryService {
  /**
   * Get all categories for a store
   */
  async getCategories(storeId: number) {
    const categories = await prisma.category.findMany({
      where: { storeId },
      include: {
        _count: {
          select: { products: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    return categories.map(category => ({
      id: category.id,
      name: category.name,
      description: category.description,
      productCount: category._count.products,
      createdAt: category.createdAt.toISOString(),
    }));
  }

  /**
   * Create new category
   */
  async createCategory(storeId: number, name: string, description?: string) {
    // Check if category name already exists in the store
    const existingCategory = await prisma.category.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        storeId,
      },
    });

    if (existingCategory) {
      throw new ValidationError('Category name already exists');
    }

    const category = await prisma.category.create({
      data: {
        name,
        description,
        storeId,
      },
    });

    logger.info('Category created', {
      categoryId: category.id,
      name: category.name,
      storeId,
    });

    return {
      id: category.id,
      name: category.name,
      description: category.description,
      createdAt: category.createdAt.toISOString(),
    };
  }

  /**
   * Update category
   */
  async updateCategory(categoryId: number, storeId: number, name?: string, description?: string) {
    const category = await prisma.category.findFirst({
      where: { id: categoryId, storeId },
    });

    if (!category) {
      throw new NotFoundError('Category not found');
    }

    // Check if new name conflicts with existing category
    if (name && name !== category.name) {
      const existingCategory = await prisma.category.findFirst({
        where: {
          name: { equals: name, mode: 'insensitive' },
          storeId,
          id: { not: categoryId },
        },
      });

      if (existingCategory) {
        throw new ValidationError('Category name already exists');
      }
    }

    const updatedCategory = await prisma.category.update({
      where: { id: categoryId },
      data: {
        ...(name && { name }),
        ...(description !== undefined && { description }),
      },
    });

    logger.info('Category updated', {
      categoryId,
      storeId,
    });

    return {
      id: updatedCategory.id,
      name: updatedCategory.name,
      description: updatedCategory.description,
    };
  }

  /**
   * Delete category
   */
  async deleteCategory(categoryId: number, storeId: number) {
    const category = await prisma.category.findFirst({
      where: { id: categoryId, storeId },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    if (!category) {
      throw new NotFoundError('Category not found');
    }

    if (category._count.products > 0) {
      throw new ValidationError('Cannot delete category with existing products');
    }

    await prisma.category.delete({
      where: { id: categoryId },
    });

    logger.info('Category deleted', {
      categoryId,
      name: category.name,
      storeId,
    });

    return { categoryId };
  }
}