import { Component } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgIf } from '@angular/common';
@Component({
  selector: 'app-login',
  imports: [FormsModule, NgIf],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login {
  username = '';
  password = '';
  error = '';

  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

  login() {
    this.http
      .post('http://127.0.0.1:8000/login', {
        username: this.username,
        password: this.password
      })
      .subscribe({
        next: (res: any) => {
          localStorage.setItem('token', res.access_token);

          // ✅ decode role (optional simple)
          const payload = JSON.parse(atob(res.access_token.split('.')[1]));
          localStorage.setItem('role', payload.role);

          this.router.navigate(['/default']); // redirect after login
        },
        error: () => {
          this.error = 'Invalid credentials';
        }
      });
  }
}
