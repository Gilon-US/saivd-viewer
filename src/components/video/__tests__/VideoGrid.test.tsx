import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import { VideoGrid, Video } from "../VideoGrid";

// Stable toast mock so tests can assert on calls (e.g. delete failure).
// `var` so the jest.mock factory can assign before initialization (Jest hoisting).
// eslint-disable-next-line no-var
var toastFn: jest.Mock;
jest.mock("@/hooks/useToast", () => {
  toastFn = jest.fn();
  return { useToast: () => ({ toast: toastFn }) };
});

// Mock next/image
jest.mock('next/image', () => ({
  __esModule: true,
  default: (props: React.ComponentProps<'img'>) => {
    return <img {...props} alt={props.alt || ''} />;
  },
}));

describe('VideoGrid', () => {
  const mockVideos: Video[] = [
    {
      id: '1',
      filename: 'test-video.mp4',
      original_url: 'https://example.com/test-video.mp4',
      original_thumbnail_url: 'https://example.com/test-thumbnail.jpg',
      preview_thumbnail_data: null,
      processed_url: null,
      processed_thumbnail_url: null,
      status: 'uploaded',
      upload_date: '2025-09-20T12:00:00Z',
    },
    {
      id: '2',
      filename: 'another-video.mp4',
      original_url: 'https://example.com/another-video.mp4',
      original_thumbnail_url: 'https://example.com/another-thumbnail.jpg',
      preview_thumbnail_data: null,
      processed_url: null,
      processed_thumbnail_url: null,
      status: 'processed',
      upload_date: '2025-09-21T12:00:00Z',
    },
  ];

  const mockProps = {
    videos: mockVideos,
    isLoading: false,
    error: null,
    onRefresh: jest.fn(),
    onOpenUploadModal: jest.fn(),
  };

  it('renders videos in a grid', () => {
    render(<VideoGrid {...mockProps} />);
    
    expect(screen.getByText('test-video.mp4')).toBeInTheDocument();
    expect(screen.getByText('another-video.mp4')).toBeInTheDocument();
  });

  it('shows empty state when no videos are available', () => {
    render(
      <VideoGrid
        {...mockProps}
        videos={[]}
      />
    );
    
    expect(screen.getByText('No videos yet')).toBeInTheDocument();
    expect(screen.getByText('Upload your first video')).toBeInTheDocument();
  });

  it('shows loading state when isLoading is true', () => {
    render(
      <VideoGrid
        {...mockProps}
        isLoading={true}
      />
    );
    
    expect(screen.getByText('Loading videos...')).toBeInTheDocument();
  });

  it('shows error state when there is an error', () => {
    render(
      <VideoGrid
        {...mockProps}
        error="Failed to load videos"
      />
    );
    
    expect(screen.getByText('Error loading videos')).toBeInTheDocument();
    expect(screen.getByText('Failed to load videos')).toBeInTheDocument();
  });

  it('calls onOpenUploadModal when upload button is clicked in empty state', () => {
    render(
      <VideoGrid
        {...mockProps}
        videos={[]}
      />
    );
    
    fireEvent.click(screen.getByText('Upload your first video'));
    expect(mockProps.onOpenUploadModal).toHaveBeenCalled();
  });

  it('calls onRefresh when refresh button is clicked in error state', () => {
    render(
      <VideoGrid
        {...mockProps}
        error="Failed to load videos"
      />
    );
    
    fireEvent.click(screen.getByText('Try again'));
    expect(mockProps.onRefresh).toHaveBeenCalled();
  });

  describe("Delete functionality", () => {
    beforeEach(() => {
      jest.clearAllMocks();
      toastFn.mockClear();
      global.fetch = jest.fn();
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('renders delete button for each video', () => {
      render(<VideoGrid {...mockProps} />);
      
      const deleteButtons = screen.getAllByTitle(/Delete "/);
      expect(deleteButtons).toHaveLength(2);
      expect(screen.getByTitle('Delete "test-video.mp4"')).toBeInTheDocument();
      expect(screen.getByTitle('Delete "another-video.mp4"')).toBeInTheDocument();
    });

    it('opens confirmation dialog when delete button is clicked', () => {
      render(<VideoGrid {...mockProps} />);
      
      const deleteButton = screen.getByTitle('Delete "test-video.mp4"');
      fireEvent.click(deleteButton);
      
      expect(screen.getByRole("heading", { name: "Delete Video" })).toBeInTheDocument();
      expect(screen.getByText("Are you sure you want to delete this video?")).toBeInTheDocument();
      const dialogPanel = screen.getByRole("heading", { name: "Delete Video" }).closest(".max-w-md");
      expect(dialogPanel).toBeTruthy();
      expect(within(dialogPanel as HTMLElement).getByText(/test-video\.mp4/)).toBeInTheDocument();
    });

    it('closes confirmation dialog when cancel is clicked', () => {
      render(<VideoGrid {...mockProps} />);
      
      // Open dialog
      const deleteButton = screen.getByTitle('Delete "test-video.mp4"');
      fireEvent.click(deleteButton);
      
      // Close dialog
      const cancelButton = screen.getByText('Cancel');
      fireEvent.click(cancelButton);
      
      expect(screen.queryByRole('heading', { name: 'Delete Video' })).not.toBeInTheDocument();
    });

    it('calls delete API and refreshes grid on successful deletion', async () => {
      const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>;
      mockFetch.mockImplementation(async (input) => {
        if (String(input).startsWith("/api/library")) {
          return {ok: true, json: async () => ({success: true, data: {items: []}})} as Response;
        }
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: { message: 'Video deleted successfully', id: '1' }
          }),
        } as Response;
      });

      render(<VideoGrid {...mockProps} />);
      
      // Open dialog
      const deleteButton = screen.getByTitle('Delete "test-video.mp4"');
      fireEvent.click(deleteButton);
      
      // Confirm deletion (heading also says "Delete Video")
      const confirmButton = screen.getByRole('button', { name: 'Delete Video' });
      fireEvent.click(confirmButton);
      
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/videos/1', {
          method: 'DELETE',
        });
        expect(mockProps.onRefresh).toHaveBeenCalled();
      });
    });

    it("shows error message on failed deletion", async () => {
      const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>;
      mockFetch.mockImplementation(async (input) => {
        if (String(input).startsWith("/api/library")) {
          return {ok: true, json: async () => ({success: true, data: {items: []}})} as Response;
        }
        return {
          ok: false,
          json: async () => ({
            success: false,
            error: { message: "Failed to delete video" },
          }),
        } as Response;
      });

      render(<VideoGrid {...mockProps} />);

      const deleteButton = screen.getByTitle('Delete "test-video.mp4"');
      fireEvent.click(deleteButton);

      const confirmButton = screen.getByRole("button", { name: "Delete Video" });
      fireEvent.click(confirmButton);

      await waitFor(() => {
        expect(toastFn).toHaveBeenCalledWith({
          title: "Delete failed",
          description: "Failed to delete video",
          variant: "error",
        });
      });
    });

    it('disables buttons during deletion process', async () => {
      const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>;
      // Mock a slow response to test loading state
      mockFetch.mockImplementation(() => 
        new Promise(resolve => setTimeout(() => resolve({
          ok: true,
          json: async () => ({ success: true, data: { message: 'Video deleted successfully', id: '1' } })
        } as Response), 100))
      );

      render(<VideoGrid {...mockProps} />);
      
      // Open dialog
      const deleteButton = screen.getByTitle('Delete "test-video.mp4"');
      fireEvent.click(deleteButton);
      
      // Confirm deletion (heading also says "Delete Video")
      const confirmButton = screen.getByRole('button', { name: 'Delete Video' });
      fireEvent.click(confirmButton);
      
      // Check that buttons are disabled during deletion
      expect(screen.getByText('Deleting...')).toBeInTheDocument();
      expect(screen.getByText('Cancel')).toBeDisabled();
    });
  });
});
