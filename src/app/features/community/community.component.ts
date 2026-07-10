import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { FirebaseService, BlogArticle, CampEvent, User } from '../../core/services/firebase.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-community',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './community.component.html',
  styleUrls: ['./community.component.scss']
})
export class CommunityComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  blogs: BlogArticle[] = [];
  events: CampEvent[] = [];

  private subs: Subscription[] = [];

  constructor(
    private authService: AuthService,
    private firebaseService: FirebaseService
  ) {}

  ngOnInit() {
    this.currentUser = this.authService.currentUserValue;

    // Load blogs
    const blogSub = this.firebaseService.getBlogs().subscribe(list => {
      this.blogs = list;
    });
    this.subs.push(blogSub);

    // Load events
    const eventSub = this.firebaseService.getEvents().subscribe(list => {
      this.events = list;
    });
    this.subs.push(eventSub);
  }

  likeBlog(blogId: string, event: Event) {
    event.stopPropagation();
    const blog = this.blogs.find(b => b.id === blogId);
    if (blog) {
      blog.likes++;
      // Save changes in localstorage list
      const blogsList: BlogArticle[] = JSON.parse(localStorage.getItem('ps_blogs') || '[]');
      const index = blogsList.findIndex(b => b.id === blogId);
      if (index > -1) {
        blogsList[index].likes = blog.likes;
        localStorage.setItem('ps_blogs', JSON.stringify(blogsList));
      }
    }
  }

  volunteerForEvent(eventId: string) {
    if (!this.currentUser) {
      alert('Please Sign In or Register to sign up for volunteering camps.');
      return;
    }

    this.firebaseService.registerForEvent(eventId, this.currentUser.uid).subscribe(updated => {
      // Refresh list
      this.firebaseService.getEvents().subscribe(list => {
        this.events = list;
      });
      alert(`Thank you for volunteering! You are signed up for: ${updated.title}`);
    });
  }

  isRegistered(ev: CampEvent): boolean {
    if (!this.currentUser) return false;
    return ev.registeredVolunteers.includes(this.currentUser.uid);
  }

  ngOnDestroy() {
    this.subs.forEach(s => s.unsubscribe());
  }
}
